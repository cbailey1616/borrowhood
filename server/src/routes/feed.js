import { listingAvailabilitySql } from '../utils/listingAvailability.js';
import { townPreviewSql, townListingPreview, townRequestPreview } from '../services/townPreview.js';
import { communityFilterSql } from '../utils/postNeighborhoods.js';
import { listingAccessSql, requestAccessSql } from '../utils/sharingPolicy.js';
import { ENABLE_PAYMENTS, REQUIRE_IDENTITY_VERIFICATION } from '../utils/constants.js';
import { Router } from 'express';
import { query } from '../utils/db.js';
import { authenticate, ENABLE_PAID_TIERS } from '../middleware/auth.js';
import { rankFeed } from '../utils/feedRanking.js';
import { feedRankingSignals, recordFeedEvents } from '../services/feedEvents.js';
import { requestActiveSql } from '../utils/requestState.js';
import { WINDOW_PAGES, loadFeedWindow, saveFeedWindow, boundFeedQuery } from '../services/feedWindows.js';
import { endorsementSummaries } from '../services/endorsements.js';
import { attachFeedCommentCounts } from '../services/feedCommentCounts.js';

// Forty UUIDs fit the feed window's filter key with room for search and scope.
const MAX_FEED_CATEGORIES = 40;
// Categories are database identifiers, including imported or seeded UUIDs.
const CATEGORY_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Resolve each author's primary key once. The bounded lateral join prevents
// a poor selectivity estimate from triggering a full users scan for every post.
const feedAuthor = owner => `JOIN LATERAL (
    SELECT id, first_name, last_name, display_name, profile_photo_url, lender_rating,
           lender_rating_count, is_verified, total_transactions, city, state, status
    FROM users WHERE id = ${owner} LIMIT 1
  ) u ON TRUE`;

// Reject distant Town-only posts before evaluating the full audience policy.
// Multi-audience, friendship, neighborhood and circle posts may cross towns.
// Every retained candidate still goes through the original policy checks.
const feedAccess = (alias, owner, viewer, fullAccess) => `CASE
    WHEN ${alias}.visibility::text = 'town'
      AND (LOWER(TRIM(u.city)), LOWER(TRIM(u.state))) <>
        (SELECT LOWER(TRIM(v.city)), LOWER(TRIM(v.state)) FROM users v WHERE v.id = ${viewer})
      THEN false
    ELSE (${fullAccess} OR ${townPreviewSql(alias, owner, viewer, { listing: alias === 'l' })})
  END`;

const router = Router();
router.post('/events', authenticate, async (req, res) => {
  const events = req.body?.events;
  if (!Array.isArray(events) || events.length > 30 || events.some(e => !e || typeof e.id !== 'string' || !UUID.test(e.id) || !['listing', 'request'].includes(e.type) || !['seen', 'click'].includes(e.event))) {
    return res.status(400).json({ error: 'Invalid feed events' });
  }
  try {
    await recordFeedEvents(req.user.id, events);
    res.json({ ok: true });
  } catch { res.status(500).json({ error: 'Could not record feed events' }); }
});

// ============================================
// GET /api/feed
// Get combined feed of listings and requests
// ============================================
router.get('/', authenticate, async (req, res) => {
  const { page = 1, limit = 20, search, type, categoryId, visibility, communityId } = req.query;
  const windowNumber = Math.floor((Number(page) - 1) / WINDOW_PAGES);
  const windowSize = Number(limit) * WINDOW_PAGES;
  const offset = ((Number(page) - 1) % WINDOW_PAGES) * Number(limit);
  if (!Number.isInteger(Number(page)) || Number(page) < 1 || Number(page) > 100000 || !Number.isInteger(Number(limit)) || Number(limit) < 1 || Number(limit) > 100) return res.status(400).json({ error: 'Invalid page' });
  const token = req.query.session;
  const summary = req.query.summary === 'true';
  const sections = req.query.layout === 'sections' && !type && !search;
  if (token && (typeof token !== 'string' || !UUID.test(token))) return res.status(400).json({ error: 'Invalid session' });
  if (communityId && (typeof communityId !== 'string' || !UUID.test(communityId))) return res.status(400).json({ error: 'Invalid neighborhood' });

  if ((!token && windowNumber > 0) || [search,type,visibility].some(value => value != null && (typeof value !== 'string' || value.length > 200))) return res.status(400).json({ error: 'Invalid feed request' });
  if (categoryId != null && (typeof categoryId !== 'string' || categoryId.length > MAX_FEED_CATEGORIES * 37 - 1)) {
    return res.status(400).json({ error: 'Invalid categories' });
  }
  const categoryIds = categoryId ? categoryId.split(',') : [];
  if (categoryIds.some(id => !CATEGORY_ID.test(id))) return res.status(400).json({ error: 'Invalid categories' });
  const filterKey = JSON.stringify([search || '', type || '', categoryId || '', visibility || '', sections, communityId || '', Number(limit)]);
  if (Buffer.byteLength(filterKey) > 2000) return res.status(400).json({ error: 'Feed filters are too long' });

  try {
    const window = summary ? null : await loadFeedWindow(req.user.id, token, filterKey, windowNumber);
    // Keep the stored offsets intact, but do not fetch earlier pages again.
    // Later keys are needed to skip pages that became entirely unavailable.
    const remaining = window?.item_keys && offset
      ? { ...window, item_keys: window.item_keys.slice(offset) }
      : window;
    if (communityId) {
      const membership = await query(`SELECT 1 FROM community_memberships cm
        JOIN communities c ON c.id = cm.community_id
        WHERE cm.user_id = $1 AND c.id = $2 AND c.is_active = true`, [req.user.id, communityId]);
      if (!membership.rows.length) return res.status(403).json({ error: 'Join this neighborhood to browse its items' });
    }
    const visibilityFilters = visibility ? visibility.split(',') : [];
    let listingSummary;
    let listingsResult = { rows: [] };
    let requestsResult = { rows: [] };

    // Parse type filters (can be comma-separated: listings,free,requests)
    const typeFilters = type ? type.split(',') : [];
    const selectedListingTypes = [
      ...(typeFilters.includes('listings') ? ['lend'] : []),
      ...(typeFilters.includes('giveaway') ? ['giveaway'] : []),
      ...(typeFilters.includes('sell') ? ['sell'] : []),
    ];
    const wantListings = typeFilters.length === 0 || selectedListingTypes.length > 0 || typeFilters.includes('free');
    const wantRequests = typeFilters.length === 0 || typeFilters.includes('requests');

    // The dedicated tabs include your matching posts. Discovery, mixed
    // filters, the Home ribbon and the new-post indicator stay neighbor-only.
    const includeOwnListings = !summary && ['listings', 'giveaway', 'sell'].includes(type);
    const includeOwnRequests = !summary && type === 'requests';

    if (wantListings) {
      let listingQuery = `
        SELECT ${summary ? 'l.created_at AS latest_post_at' : `
          l.id,
          'listing' as type,
          l.title,
          l.description,
          l.condition,
          l.is_free,
          l.direct_fee,
          l.is_available,
          ${listingAvailabilitySql()} as availability_status,
          EXISTS (SELECT 1 FROM borrow_transactions t WHERE t.listing_id = l.id
            AND t.status IN ('picked_up', 'return_pending')) as is_borrowed,
          l.price_per_day,
          l.created_at,
          to_char(l.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_exact,
          u.id as user_id,
          u.first_name,
          u.last_name,
          u.display_name,
          u.profile_photo_url,
          u.lender_rating as rating,
          u.lender_rating_count as rating_count,
          u.is_verified,
          u.total_transactions,
          l.owner_id,
          l.listing_type,
          l.visibility as listing_visibility,
          u.city as owner_city,
          cat.name as category_name,
          cat.icon as category_icon,
          (SELECT url FROM listing_photos WHERE listing_id = l.id ORDER BY sort_order LIMIT 1) as photo_url`}
        FROM listings l
        ${feedAuthor('l.owner_id')}
        LEFT JOIN categories cat ON l.category_id = cat.id
        WHERE l.status = 'active'
          AND l.moderation_removed_at IS NULL
          ${!ENABLE_PAYMENTS ? 'AND l.is_free = true AND (l.price_per_day IS NULL OR l.price_per_day = 0) AND (l.deposit_amount IS NULL OR l.deposit_amount = 0)' : ''}
          AND l.is_available = true
          AND NOT EXISTS (SELECT 1 FROM borrow_transactions active_exchange
            WHERE active_exchange.listing_id = l.id
              AND active_exchange.status IN ('approved', 'paid', 'picked_up', 'return_pending'))`;

      const listingParams = [];

      if (search) {
        listingQuery += ` AND (l.title ILIKE $${listingParams.length + 1} OR l.description ILIKE $${listingParams.length + 1})`;
        listingParams.push(`%${search}%`);
      }

      if (selectedListingTypes.length > 0 || typeFilters.includes('free')) {
        const choices = [];
        if (selectedListingTypes.length > 0) {
          listingParams.push(selectedListingTypes);
          choices.push(`l.listing_type = ANY($${listingParams.length}::text[])`);
        }
        if (typeFilters.includes('free')) choices.push('(l.is_free = true AND l.direct_fee IS NULL)');
        listingQuery += ` AND (${choices.join(' OR ')})`;
      }

      if (categoryIds.length) {
        listingParams.push(categoryIds);
        listingQuery += ` AND l.category_id = ANY($${listingParams.length}::uuid[])`;
      }

      const fullAccess = listingAccessSql('l', '$' + (listingParams.length + 1), { discovery: true, joinedOwner: 'u' });
      if (!summary) listingQuery = listingQuery.replace('SELECT', `SELECT ${fullAccess} AS full_access,`);
      listingQuery += ' AND ' + feedAccess('l', 'owner_id', '$' + (listingParams.length + 1), fullAccess);
      listingParams.push(req.user.id);
      const listingViewer = '$' + listingParams.length;
      if (!includeOwnListings) listingQuery += ` AND l.owner_id != ${listingViewer}`;
      if (visibilityFilters.length) {
        listingQuery += " AND string_to_array(l.visibility::text, ',') && $" + (listingParams.length + 1) + '::text[]';
        listingParams.push(visibilityFilters);
      }
      if (communityId) {
        listingParams.push(communityId);
        listingQuery += ' AND ' + communityFilterSql('l', '$' + listingParams.length, listingViewer);
      }
      // Private inventory belongs in My Items, not the discovery feed.
      listingQuery += " AND l.privacy_version = 1 AND l.visibility != 'private'";

      if (!summary) listingQuery = boundFeedQuery(listingQuery, listingParams, 'l', 'listing', remaining, windowSize);
      else listingQuery += ' ORDER BY l.created_at DESC,l.id DESC LIMIT 1';

      // The app's update indicator only binds the viewer as $1. In that
      // case both newest-row lookups can use the same snapshot and trip.
      if (summary && wantRequests && listingParams.length === 1 && listingParams[0] === req.user.id) {
        listingSummary = listingQuery;
      } else {
        listingsResult = await query(listingQuery, listingParams);
      }
    }

    // Get requests if applicable
    if (wantRequests) {
      let requestQuery = `
        SELECT ${summary ? 'r.created_at AS latest_post_at' : `
          ${sections ? 'COUNT(*) OVER()::int AS request_count,' : ''}
          r.id,
          'request' as type,
          r.type as request_type,
          r.category_id AS request_category_id,
          r.title,
          r.description,
          r.photo_url,
          r.needed_from,
          r.needed_until,
          r.expires_at,
          ${requestActiveSql('r')} AS accepting_offers,
          r.created_at,
          to_char(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_exact,
          r.visibility,
          u.id as user_id,
          u.first_name,
          u.last_name,
          u.display_name,
          u.profile_photo_url,
          u.is_verified`}
        FROM item_requests r
        ${feedAuthor('r.user_id')}
        WHERE ${requestActiveSql('r')}
          AND r.moderation_removed_at IS NULL
          ${includeOwnRequests ? '' : 'AND r.user_id != $1'}`;

      const requestParams = [req.user.id];

      const fullAccess = requestAccessSql('r', '$1', { joinedOwner: 'u' });
      if (!summary) requestQuery = requestQuery.replace('SELECT', `SELECT ${fullAccess} AS full_access,`);
      requestQuery += ' AND ' + feedAccess('r', 'user_id', '$1', fullAccess);
      if (visibilityFilters.length) {
        requestQuery += " AND string_to_array(r.visibility::text, ',') && $" + (requestParams.length + 1) + '::text[]';
        requestParams.push(visibilityFilters);
      }
      if (communityId) {
        requestParams.push(communityId);
        requestQuery += ' AND ' + communityFilterSql('r', '$' + requestParams.length, '$1');
      }

      if (categoryIds.length) {
        requestParams.push(categoryIds);
        requestQuery += ` AND r.category_id = ANY($${requestParams.length}::uuid[])`;
      }
      if (search) {
        requestQuery += ` AND (r.title ILIKE $${requestParams.length + 1} OR r.description ILIKE $${requestParams.length + 1})`;
        requestParams.push(`%${search}%`);
      }

      if (!summary) requestQuery = boundFeedQuery(requestQuery, requestParams, 'r', 'request', remaining, windowSize, sections);
      else requestQuery += ' ORDER BY r.created_at DESC,r.id DESC LIMIT 1';

      if (listingSummary) requestQuery = `(${listingSummary}) UNION ALL (${requestQuery})`;
      requestsResult = await query(requestQuery, requestParams);
    }

    // Use the same current access/status rules as the feed. The lightweight
    // summary uses an indexed newest-row lookup, skips ranking and sessions,
    // and never exposes identities.
    const latestTime = [...listingsResult.rows, ...requestsResult.rows]
      .filter(row => summary || row.user_id !== req.user.id)
      .reduce((latest, row) => Math.max(latest, new Date(summary ? row.latest_post_at : row.created_at).getTime() || 0), 0);
    const latestPostAt = latestTime ? new Date(latestTime).toISOString() : null;
    if (summary) return res.json({ latestPostAt });

    // Determine if we need to mask owner info on town listings
    const needsMasking = false;

    const maskedUser = {
      id: null,
      firstName: 'Verified',
      lastName: 'Owner',
      profilePhotoUrl: null,
      rating: 0,
      ratingCount: 0,
      isVerified: true,
      totalTransactions: 0,
    };

    // Combine and sort by created_at
    const listings = listingsResult.rows.map(l => {
      if (l.full_access === false) return townListingPreview(l);
      const isTownListing = (l.listing_visibility || '').split(',').includes('town') && l.owner_id !== req.user.id;
      const ownerMasked = needsMasking && isTownListing;

      return {
        id: l.id,
        type: 'listing',
        ...(l.owner_id === req.user.id && { isOwner: true }),
        title: l.title,
        description: l.description,
        condition: l.condition,
        isFree: l.is_free,
      directFee: l.direct_fee || null,
        listingType: l.listing_type || 'lend',
        isAvailable: l.is_available,
        availabilityStatus: l.availability_status,
        isBorrowed: l.is_borrowed === true,
        pricePerDay: l.price_per_day ? parseFloat(l.price_per_day) : null,
        photoUrl: l.photo_url,
        category: l.category_name || null,
        categoryIcon: l.category_icon || null,
        createdAt: l.created_at,
        user: ownerMasked ? maskedUser : {
          id: l.user_id,
          firstName: l.display_name || l.first_name,
          lastName: l.display_name ? '' : (l.last_name ? l.last_name.charAt(0) + '.' : ''),
          profilePhotoUrl: l.profile_photo_url,
          rating: parseFloat(l.rating) || 0,
          ratingCount: l.rating_count,
          isVerified: l.is_verified === true,
          totalTransactions: l.total_transactions,
        },
        owner: {
          id: ownerMasked ? null : l.owner_id,
        },
        ...(ownerMasked && { ownerMasked: true }),
      };
    });

    const requests = requestsResult.rows.map(r => r.full_access === false ? townRequestPreview(r, true) : ({
      id: r.id,
      type: 'request',
      ...(r.user_id === req.user.id && { isOwner: true }),
      requestType: r.request_type,
      categoryId: r.request_category_id ?? null,
      photoUrl: r.photo_url || null,
      title: r.title,
      description: r.description,
      neededFrom: r.needed_from,
      neededUntil: r.needed_until,
      isExpired: !r.accepting_offers,
      createdAt: r.created_at,
      user: {
        id: r.user_id,
        firstName: r.display_name || r.first_name,
        lastName: r.display_name ? '' : (r.last_name ? r.last_name.charAt(0) + '.' : ''),
        profilePhotoUrl: r.profile_photo_url,
        isVerified: r.is_verified === true,
      },
    }));

    const candidates = [...listings, ...requests];
    const permitted = new Map(candidates.map(item => [item.type + ':' + item.id, item]));
    let snapshot = window;
    if (!snapshot.item_keys) {
      const exactTimes = new Map([
        ...listingsResult.rows.map(row => [`listing:${row.id}`,row.created_at_exact || new Date(row.created_at).toISOString()]),
        ...requestsResult.rows.map(row => [`request:${row.id}`,row.created_at_exact || new Date(row.created_at).toISOString()]),
      ]);
      const chronological = (sections ? listings : candidates).sort((a,b) =>
        exactTimes.get(`${b.type}:${b.id}`).localeCompare(exactTimes.get(`${a.type}:${a.id}`))
        || b.id.localeCompare(a.id) || b.type.localeCompare(a.type));
      const batch = chronological.slice(0, windowSize);
      const ribbon = sections ? requests.slice(0, windowSize) : [];
      const rankingCandidates = [...batch, ...ribbon];
      const signals = await feedRankingSignals(req.user.id, rankingCandidates);
      const rank = items => rankFeed(items, signals, new Date(window.snapshot_at).getTime(), token || 'default')
        .map(item => item.type + ':' + item.id);
      const last = batch.at(-1);
      const lastRaw = last && (last.type === 'listing' ? listingsResult.rows : requestsResult.rows).find(row => row.id === last.id);
      snapshot = await saveFeedWindow(req.user.id, token, filterKey, windowNumber, {
        snapshot_at: window.snapshot_at, item_keys: rank(batch), request_keys: window.ribbon_keys || rank(ribbon).slice(0,8),
        next_cursor: last ? { createdAt: lastRaw.created_at_exact || last.createdAt, id: last.id, type: last.type } : null,
        has_more: chronological.length > windowSize,
        request_count: sections ? (window.request_count ?? Number(requestsResult.rows[0]?.request_count || requests.length)) : 0,
        latest_post_at: window.latest_post_at || latestPostAt,
      });
      // Another request may have won snapshot creation with different candidates.
      // Resolve the persisted keys through current access checks on a retry.
      if (snapshot.item_keys.some(key => !permitted.has(key))) {
        return res.status(409).json({ error: 'The feed changed. Pull down to refresh.' });
      }
    }
    let nextOffset = offset;
    let resolvedPage = Number(page);
    let feed;
    do {
      feed = snapshot.item_keys.slice(nextOffset, nextOffset+Number(limit)).map(key => permitted.get(key)).filter(Boolean);
      nextOffset += Number(limit);
      if (feed.length || nextOffset >= snapshot.item_keys.length) break;
      resolvedPage += 1;
    } while (nextOffset < snapshot.item_keys.length);
    // An exhausted/revoked window advances to the next window on the next call.
    if (!feed.length && snapshot.has_more) resolvedPage = (windowNumber+1)*WINDOW_PAGES;
    const visibleRequests = snapshot.request_keys.map(key => permitted.get(key)).filter(Boolean);
    const visibleAuthors = [...feed, ...visibleRequests].filter(item => !item.ownerMasked && !item.previewOnly && item.user?.id);
    const ranks = await endorsementSummaries(visibleAuthors.map(item => item.user.id));
    for (const item of visibleAuthors) item.user.endorsement = ranks.get(item.user.id);
    await attachFeedCommentCounts([...feed, ...(sections ? visibleRequests : [])], req.user.id);

    res.json({
      items: feed,
      ...(sections ? { requests: visibleRequests, requestCount: snapshot.request_count } : {}),
      latestPostAt: snapshot.latest_post_at,
      page: resolvedPage,
      limit: parseInt(limit),
      hasMore: snapshot.has_more || snapshot.item_keys.slice(nextOffset).some(key => permitted.has(key)),
    });
  } catch (err) {
    console.error('Get feed error:', err);
    res.status(err.status || 500).json({ error: err.status === 409 ? err.message : 'Failed to get feed' });
  }
});

export default router;
