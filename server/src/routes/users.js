import { screenContent, unblockedSql, profileVisibleSql } from '../services/contentPolicy.js';
import { endorsementSummary } from '../services/endorsements.js';
import { friendshipSummary, friendshipSummaries } from '../services/friendshipSummary.js';
import { ENABLE_PAYMENTS, REQUIRE_IDENTITY_VERIFICATION } from '../utils/constants.js';
import { requirePaymentsEnabled } from '../middleware/freeLaunch.js';
import { Router } from 'express';
import { query } from '../utils/db.js';
import { authenticate, requireVerified, requireAdmin, ENABLE_PAID_TIERS } from '../middleware/auth.js';
import { body, validationResult } from 'express-validator';
import {
  stripe,
  createConnectAccount,
  createConnectAccountLink,
  getConnectAccount,
  cancelPaymentIntent,
} from '../services/stripe.js';
import { sendNotification } from '../services/notifications.js';

const router = Router();
router.use(screenContent());

// Helper: format public-facing name
// If display_name is set, use it alone. Otherwise first_name + last initial.
function publicName(user) {
  if (user.display_name) {
    return { firstName: user.display_name, lastName: '' };
  }
  const lastInitial = user.last_name ? user.last_name.charAt(0) + '.' : '';
  return { firstName: user.first_name, lastName: lastInitial };
}

// ============================================
// PATCH /api/users/me
// Update current user profile
// ============================================
router.patch('/me', authenticate,
  body('firstName').optional().trim().isLength({ min: 1, max: 100 }),
  body('lastName').optional().trim().isLength({ min: 1, max: 100 }),
  body('phone').optional().trim(),
  body('bio').optional().isLength({ max: 500 }),
  body('city').optional().trim().isLength({ max: 100 }),
  body('state').optional().trim().isLength({ max: 50 }),
  body('displayName').optional().trim().isLength({ max: 100 }),
  body('profilePhotoUrl').optional(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.error('Profile update validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    console.log('Profile update request for user:', req.user.id, 'data:', Object.keys(req.body));

    const { firstName, lastName, phone, bio, city, state, profilePhotoUrl, displayName } = req.body;
    const editsTown = city !== undefined || state !== undefined;
    // The Railway schema has a legacy latitude/longitude pair. The original
    // PostGIS schema and town-only installs do not have these columns.
    const userResult = await query(editsTown
      ? `SELECT is_verified, (SELECT count(*) = 2 FROM pg_attribute
           WHERE attrelid = 'users'::regclass AND attname IN ('latitude', 'longitude') AND NOT attisdropped
         ) AS has_coordinates FROM users WHERE id = $1`
      : 'SELECT is_verified FROM users WHERE id = $1', [req.user.id]);
    const isVerified = userResult.rows[0]?.is_verified;

    if (isVerified && (firstName !== undefined || lastName !== undefined)) {
      return res.status(403).json({ error: 'Name is locked to your verified identity. Contact support to request a correction.' });
    }
    if (isVerified && editsTown) {
      return res.status(403).json({ error: 'Address is locked to your verified identity. Contact support to request a correction.' });
    }

    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (firstName !== undefined) {
      updates.push(`first_name = $${paramIndex++}`);
      values.push(firstName);
    }
    if (lastName !== undefined) {
      updates.push(`last_name = $${paramIndex++}`);
      values.push(lastName);
    }
    if (phone !== undefined) {
      updates.push(`phone = $${paramIndex++}`);
      values.push(phone);
    }
    if (bio !== undefined) {
      updates.push(`bio = $${paramIndex++}`);
      values.push(bio);
    }
    if (city !== undefined) {
      updates.push(`city = $${paramIndex++}`);
      values.push(city);
    }
    if (state !== undefined) {
      updates.push(`state = $${paramIndex++}`);
      values.push(state);
    }
    if (profilePhotoUrl !== undefined) {
      updates.push(`profile_photo_url = $${paramIndex++}`);
      values.push(profilePhotoUrl);
    }
    // Never persist a device fix sent by an older client. Clear outdated
    // coordinates when the member edits their town or state.
    if (editsTown && userResult.rows[0]?.has_coordinates) {
      updates.push('latitude = NULL', 'longitude = NULL');
    }
    if (displayName !== undefined) {
      updates.push(`display_name = $${paramIndex++}`);
      values.push(displayName);
    }

    if (updates.length === 0) {
      // Build 307 submits just the changed coordinate fields if a new fix
      // resolves to the same town. Acknowledge it without writing the fix.
      const fields = Object.keys(req.body);
      if (fields.length && fields.every(key => key === 'latitude' || key === 'longitude')) {
        return res.json({ success: true });
      }
      return res.status(400).json({ error: 'No updates provided' });
    }

    values.push(req.user.id);

    try {
      const updateQuery = `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramIndex}`;
      console.log('Profile update query:', updateQuery, 'values count:', values.length);

      await query(updateQuery, values);
      console.log('Profile updated successfully for user:', req.user.id);
      res.json({ success: true });
    } catch (err) {
      console.error('Update user error:', err);
      console.error('Query was:', `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramIndex}`);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  }
);

// ============================================
// GET /api/users/me/friends
// Get accepted friends list
// ============================================
router.get('/me/friends', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.first_name, u.last_name, u.display_name, u.profile_photo_url
       FROM friendships f
       JOIN users u ON f.friend_id = u.id
       WHERE f.user_id = $1 AND f.status = 'accepted' AND ${unblockedSql('u.id', '$1')}
       ORDER BY COALESCE(u.display_name, u.first_name), u.last_name`,
      [req.user.id]
    );

    res.json(result.rows.map(u => ({
      id: u.id,
      ...publicName(u),
      profilePhotoUrl: u.profile_photo_url,
    })));
  } catch (err) {
    console.error('Get friends error:', err);
    res.status(500).json({ error: 'Failed to get friends' });
  }
});

// ============================================
// GET /api/users/me/friend-requests
// Get pending friend requests (people who want to be your friend)
// ============================================
router.get('/me/friend-requests', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT f.id as request_id, u.id, u.first_name, u.last_name, u.display_name, u.profile_photo_url, f.created_at
       FROM friendships f
       JOIN users u ON f.user_id = u.id
       WHERE f.friend_id = $1 AND f.status = 'pending' AND ${unblockedSql('u.id', '$1')}
       ORDER BY f.created_at DESC`,
      [req.user.id]
    );

    res.json(result.rows.map(r => ({
      requestId: r.request_id,
      id: r.id,
      ...publicName(r),
      profilePhotoUrl: r.profile_photo_url,
      requestedAt: r.created_at,
    })));
  } catch (err) {
    console.error('Get friend requests error:', err);
    res.status(500).json({ error: 'Failed to get friend requests' });
  }
});

// ============================================
// POST /api/users/me/friend-requests/:requestId/accept
// Accept a friend request
// ============================================
router.post('/me/friend-requests/:requestId/accept', authenticate, async (req, res) => {
  try {
    // Find the pending request
    const request = await query(
      `SELECT user_id, friend_id FROM friendships
       WHERE id = $1 AND friend_id = $2 AND status = 'pending' AND ${unblockedSql('friendships.user_id', '$2')}`,
      [req.params.requestId, req.user.id]
    );

    if (request.rows.length === 0) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    const { user_id: requesterId } = request.rows[0];

    // Accept the request and create the reverse friendship
    await query(
      `UPDATE friendships SET status = 'accepted' WHERE id = $1`,
      [req.params.requestId]
    );

    // Create reverse friendship (so both can see each other)
    await query(
      `INSERT INTO friendships (user_id, friend_id, status)
       VALUES ($1, $2, 'accepted')
       ON CONFLICT (user_id, friend_id) DO UPDATE SET status = 'accepted'`,
      [req.user.id, requesterId]
    );

    // Notify the requester that their request was accepted
    const accepter = await query(
      'SELECT first_name, last_name, display_name FROM users WHERE id = $1',
      [req.user.id]
    );
    const accepterFirst = accepter.rows[0]?.display_name || accepter.rows[0]?.first_name;
    const accepterLastInitial = accepter.rows[0]?.last_name ? accepter.rows[0].last_name.charAt(0) + '.' : '';
    const friendName = accepter.rows[0]
      ? `${accepterFirst} ${accepterLastInitial}`
      : null;

    await sendNotification(requesterId, 'friend_accepted', {
      friendName,
      fromUserId: req.user.id,
    });

    res.json({ success: true });
  } catch (err) {
    console.error('Accept friend request error:', err);
    res.status(500).json({ error: 'Failed to accept friend request' });
  }
});

// ============================================
// POST /api/users/me/friend-requests/:requestId/decline
// Decline a friend request
// ============================================
router.post('/me/friend-requests/:requestId/decline', authenticate, async (req, res) => {
  try {
    const result = await query(
      `DELETE FROM friendships
       WHERE id = $1 AND friend_id = $2 AND status = 'pending' AND ${unblockedSql('friendships.user_id', '$2')}
       RETURNING id`,
      [req.params.requestId, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Decline friend request error:', err);
    res.status(500).json({ error: 'Failed to decline friend request' });
  }
});

async function peopleWithFriendship(viewerId, people) {
  const statuses = await friendshipSummaries(viewerId, people.map(person => person.id));
  return people.map(person => {
    const friendship = statuses.get(person.id);
    return {
      id: person.id,
      ...publicName(person),
      profilePhotoUrl: person.profile_photo_url,
      city: person.city,
      state: person.state,
      friendship,
      isFriend: friendship.status === 'accepted',
      requestPending: friendship.status === 'pending',
      ...(person.normalized_phone && { matchedPhone: person.normalized_phone }),
    };
  });
}

// ============================================
// GET /api/users/suggested
// Get suggested users from the same neighborhood
// ============================================
router.get('/suggested', authenticate, async (req, res) => {
  const { neighborhood } = req.query;

  try {
    let result;

    if (neighborhood) {
      // Get users in the specified community
      result = await query(
        `SELECT u.id, u.first_name, u.last_name, u.display_name, u.profile_photo_url, u.city, u.state
         FROM community_memberships m
         JOIN users u ON m.user_id = u.id
         WHERE m.community_id = $1 AND u.id != $2 AND ${unblockedSql('u.id', '$2')}
           AND EXISTS (SELECT 1 FROM community_memberships mine
             WHERE mine.community_id = m.community_id AND mine.user_id = $2)
         ORDER BY m.joined_at DESC
         LIMIT 20`,
        [neighborhood, req.user.id]
      );
    } else {
      // Get users in any community the current user is in
      result = await query(
        `SELECT u.id, u.first_name, u.last_name, u.display_name, u.profile_photo_url, u.city, u.state
         FROM users u
         WHERE u.id != $1 AND ${unblockedSql('u.id', '$1')} AND EXISTS (
           SELECT 1 FROM community_memberships m
           JOIN community_memberships m2 ON m.community_id = m2.community_id
           WHERE m.user_id = $1 AND m2.user_id = u.id
         )
         ORDER BY COALESCE(u.display_name, u.first_name), u.last_name
         LIMIT 20`,
        [req.user.id]
      );
    }

    res.json(await peopleWithFriendship(req.user.id, result.rows));
  } catch (err) {
    console.error('Get suggested users error:', err);
    res.status(500).json({ error: 'Failed to get suggested users' });
  }
});

// ============================================
// GET /api/users/search
// Search for users to add as friends
// ============================================
router.get('/search', authenticate, async (req, res) => {
  const raw = req.query.q;
  if (typeof raw !== 'string') return res.json([]);
  const term = raw.trim().replace(/\s+/g, ' ').replace(/ (\S)\.$/, ' $1');
  if (term.length < 2 || term.length > 255) return res.json([]);

  try {
    let result;
    if (term.includes('@')) {
      // Email signup normalizes addresses (including Gmail dots and tags).
      // Social providers may have saved the original spelling. Match either
      // complete address without exposing the email or listing an entire domain.
      const input = { body: { email: term } };
      const validation = await body('email').isEmail().bail().normalizeEmail().run(input);
      if (!validation.isEmpty()) return res.json([]);
      result = await query(
        `SELECT id, first_name, last_name, display_name, profile_photo_url, city, state
         FROM users
         WHERE id != $1 AND ${unblockedSql('users.id', '$1')}
           AND LOWER(email) IN (LOWER($2), LOWER($3))
         ORDER BY (LOWER(email) = LOWER($2)) DESC, id
         LIMIT 20`,
        [req.user.id, term, input.body.email]
      );
    } else {
      // Search both the sign-up and public names. Split prefixes allow
      // "Sam R" to find "Samuel Rivera". Treat '%' and '_' as literal text.
      const name = term.replace(/[’‘']/g, '');
      if (name.length < 2) return res.json([]);
      const space = name.indexOf(' ');
      const first = space < 0 ? null : name.slice(0, space);
      const last = space < 0 ? null : name.slice(space + 1);
      result = await query(
        `WITH people AS (
           SELECT id, first_name, last_name, display_name, profile_photo_url, city, state,
             LOWER(TRANSLATE(first_name, '’‘''', '')) AS given,
             LOWER(TRANSLATE(last_name, '’‘''', '')) AS family,
             LOWER(TRANSLATE(display_name, '’‘''', '')) AS nickname
           FROM users WHERE id != $1 AND ${unblockedSql('users.id', '$1')}
         ), names AS (
           SELECT *, REGEXP_REPLACE(given || ' ' || family, '[[:space:]]+', ' ', 'g') AS full_name,
             REGEXP_REPLACE(nickname, '[[:space:]]+', ' ', 'g') AS public_name
           FROM people
         )
         SELECT id, first_name, last_name, display_name, profile_photo_url, city, state
         FROM names
         WHERE STRPOS(full_name, LOWER($2)) > 0
            OR STRPOS(public_name, LOWER($2)) > 0
            OR (STARTS_WITH(family, LOWER($4)) AND
                (STARTS_WITH(given, LOWER($3)) OR STARTS_WITH(public_name, LOWER($3))))
         ORDER BY CASE
           WHEN LOWER($2) IN (full_name, public_name) THEN 0
           WHEN LOWER($2) IN (given, family) THEN 1
           WHEN STARTS_WITH(full_name, LOWER($2)) OR STARTS_WITH(public_name, LOWER($2)) THEN 2
           WHEN STARTS_WITH(family, LOWER($4)) AND
                (STARTS_WITH(given, LOWER($3)) OR STARTS_WITH(public_name, LOWER($3))) THEN 3
           ELSE 4 END, COALESCE(public_name, given), id
         LIMIT 20`,
        [req.user.id, name, first, last]
      );
    }

    res.json(await peopleWithFriendship(req.user.id, result.rows));
  } catch (err) {
    console.error('Search users error:', err);
    res.status(500).json({ error: 'Failed to search users' });
  }
});

// ============================================
// POST /api/users/contacts/match
// Find users matching phone contacts
// ============================================
router.post('/contacts/match', authenticate, async (req, res) => {
  const { phoneNumbers } = req.body;

  if (!phoneNumbers || !Array.isArray(phoneNumbers) || phoneNumbers.length === 0) {
    return res.json([]);
  }

  try {
    // Use one array parameter even for large address books. Ignore broken
    // entries, extensions and formatting. Keep non-North-American prefixes
    // so different international numbers with the same suffix cannot match.
    const normalizedNumbers = new Set();
    for (const number of phoneNumbers) {
      if (typeof number !== 'string') continue;
      const digits = number.split(/(?:ext\.?|x|#|[,;])/i, 1)[0].replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) continue;
      normalizedNumbers.add(digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits);
    }
    if (!normalizedNumbers.size) return res.json([]);

    const result = await query(
      `WITH contacts AS (
         SELECT id, first_name, last_name, display_name, profile_photo_url, city, state,
           REGEXP_REPLACE(REGEXP_REPLACE(phone, '(ext[.]?|x|#|[,;]).*$', '', 'i'), '[^0-9]', '', 'g') AS digits
         FROM users WHERE phone IS NOT NULL AND id != $1 AND ${unblockedSql('users.id', '$1')}
       ), normalized AS (
         SELECT *, CASE WHEN LENGTH(digits) = 11 AND LEFT(digits, 1) = '1'
                        THEN RIGHT(digits, 10) ELSE digits END AS normalized_phone
         FROM contacts
       )
       SELECT id, first_name, last_name, display_name, profile_photo_url, city, state, normalized_phone
       FROM normalized WHERE normalized_phone = ANY($2::text[])
       ORDER BY COALESCE(display_name, first_name), id`,
      [req.user.id, [...normalizedNumbers]]
    );

    res.json(await peopleWithFriendship(req.user.id, result.rows));
  } catch (err) {
    console.error('Match contacts error:', err);
    res.status(500).json({ error: 'Failed to match contacts' });
  }
});

// ============================================
// POST /api/users/me/friends
// Send a friend request (pending until accepted)
// ============================================
router.post('/me/friends', authenticate,
  body('friendId').isUUID(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { friendId } = req.body;

    if (friendId === req.user.id) {
      return res.status(400).json({ error: 'Cannot add yourself as friend' });
    }

    try {
      const access = await query(`SELECT id FROM users WHERE id=$1 AND ${unblockedSql('users.id', '$2')}`, [friendId, req.user.id]);
      if (!access.rows.length) return res.status(404).json({ error: 'User not available' });
      // Check if they already sent us a request - if so, auto-accept
      const existingRequest = await query(
        `SELECT id FROM friendships
         WHERE user_id = $1 AND friend_id = $2 AND status = 'pending'`,
        [friendId, req.user.id]
      );

      if (existingRequest.rows.length > 0) {
        // They already requested us, so accept their request and create mutual friendship
        await query(
          `UPDATE friendships SET status = 'accepted' WHERE id = $1`,
          [existingRequest.rows[0].id]
        );
        await query(
          `INSERT INTO friendships (user_id, friend_id, status)
           VALUES ($1, $2, 'accepted')
           ON CONFLICT (user_id, friend_id) DO UPDATE SET status = 'accepted'`,
          [req.user.id, friendId]
        );

        // Notify both users they're now friends
        const currentUser = await query(
          'SELECT first_name, last_name, display_name FROM users WHERE id = $1',
          [req.user.id]
        );
        const curFirst = currentUser.rows[0]?.display_name || currentUser.rows[0]?.first_name;
        const curLastInitial = currentUser.rows[0]?.last_name ? currentUser.rows[0].last_name.charAt(0) + '.' : '';
        const currentName = currentUser.rows[0]
          ? `${curFirst} ${curLastInitial}`
          : null;

        await sendNotification(friendId, 'friend_accepted', {
          friendName: currentName,
          fromUserId: req.user.id,
        });

        return res.status(201).json({ success: true, status: 'accepted' });
      }

      // Check if already friends
      const alreadyFriends = await query(
        `SELECT id FROM friendships
         WHERE user_id = $1 AND friend_id = $2 AND status = 'accepted'`,
        [req.user.id, friendId]
      );

      if (alreadyFriends.rows.length > 0) {
        return res.status(200).json({ success: true, status: 'already_friends' });
      }

      // Retrying a sent request must not send another notification.
      const inserted = await query(
        `INSERT INTO friendships (user_id, friend_id, status)
         VALUES ($1, $2, 'pending')
         ON CONFLICT (user_id, friend_id) DO NOTHING RETURNING id`,
        [req.user.id, friendId]
      );
      if (!inserted.rows.length) {
        const { status } = await friendshipSummary(req.user.id, friendId);
        return res.status(200).json({ success: true, status });
      }

      // Get requester name for notification
      const requester = await query(
        'SELECT first_name, last_name, display_name FROM users WHERE id = $1',
        [req.user.id]
      );
      const reqFirst = requester.rows[0]?.display_name || requester.rows[0]?.first_name;
      const reqLastInitial = requester.rows[0]?.last_name ? requester.rows[0].last_name.charAt(0) + '.' : '';
      const fromName = requester.rows[0]
        ? `${reqFirst} ${reqLastInitial}`
        : null;

      await sendNotification(friendId, 'friend_request', {
        fromName,
        fromUserId: req.user.id,
      });

      res.status(201).json({ success: true, status: 'pending' });
    } catch (err) {
      console.error('Add friend error:', err);
      res.status(500).json({ error: 'Failed to send friend request' });
    }
  }
);

// ============================================
// DELETE /api/users/me/friends/:friendId
// Remove close friend (bidirectional)
// ============================================
router.delete('/me/friends/:friendId', authenticate, async (req, res) => {
  try {
    const friendId = req.params.friendId;

    // Remove both directions of the friendship
    await query(
      `DELETE FROM friendships
       WHERE (user_id = $1 AND friend_id = $2)
          OR (user_id = $2 AND friend_id = $1)`,
      [req.user.id, friendId]
    );

    // Cancel pending close_friends transactions between these users
    const pendingTxns = await query(
      `SELECT bt.id, bt.stripe_payment_intent_id, bt.listing_id
       FROM borrow_transactions bt
       JOIN listings l ON bt.listing_id = l.id
       WHERE 'close_friends' = ANY(string_to_array(l.visibility::text, ','))
         AND bt.status IN ('pending', 'approved')
         AND (
           (bt.borrower_id = $1 AND bt.lender_id = $2)
           OR (bt.borrower_id = $2 AND bt.lender_id = $1)
         )`,
      [req.user.id, friendId]
    );

    for (const txn of pendingTxns.rows) {
      // Cancel Stripe PaymentIntent if present
      if (txn.stripe_payment_intent_id) {
        try {
          await cancelPaymentIntent(txn.stripe_payment_intent_id);
        } catch (stripeErr) {
          console.error(`Failed to cancel PI ${txn.stripe_payment_intent_id} for txn ${txn.id}:`, stripeErr.message);
        }
      }

      // Set transaction to cancelled
      await query(
        `UPDATE borrow_transactions SET status = 'cancelled', updated_at = NOW() WHERE id = $1`,
        [txn.id]
      );

      // Re-enable listing availability
      await query(
        `UPDATE listings SET is_available = true WHERE id = $1`,
        [txn.listing_id]
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Remove friend error:', err);
    res.status(500).json({ error: 'Failed to remove friend' });
  }
});

// ============================================
// GET /api/users/me/connect-status
// Get Stripe Connect account status
// ============================================
router.get('/me/connect-status', authenticate, async (req, res) => {
  try {
    const result = await query(
      'SELECT stripe_connect_account_id FROM users WHERE id = $1',
      [req.user.id]
    );

    const accountId = result.rows[0]?.stripe_connect_account_id;

    if (!accountId) {
      return res.json({
        hasAccount: false,
        accountId: null,
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: false,
      });
    }

    // Get account details from Stripe
    const account = await getConnectAccount(accountId);

    res.json({
      hasAccount: true,
      accountId: account.id,
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
      requirements: account.requirements,
    });
  } catch (err) {
    console.error('Get connect status error:', err);
    res.status(500).json({ error: 'Failed to get Connect status' });
  }
});

// ============================================
// POST /api/users/me/connect-account
// Create a Stripe Connect account
// ============================================
router.post('/me/connect-account', authenticate, requirePaymentsEnabled, requireVerified, async (req, res) => {
  try {
    // Check if user already has a Connect account
    const existing = await query(
      'SELECT stripe_connect_account_id FROM users WHERE id = $1',
      [req.user.id]
    );

    if (existing.rows[0]?.stripe_connect_account_id) {
      return res.status(400).json({ error: 'Connect account already exists' });
    }

    // Get user details for pre-filling Connect onboarding
    const userResult = await query(
      'SELECT email, first_name, last_name, phone, date_of_birth, address_line1, city, state, zip_code FROM users WHERE id = $1',
      [req.user.id]
    );

    const user = userResult.rows[0];

    // Build individual object with verified data
    const individual = {};
    if (user.first_name) individual.first_name = user.first_name;
    if (user.last_name) individual.last_name = user.last_name;
    if (user.email) individual.email = user.email;
    if (user.phone) individual.phone = user.phone;
    if (user.date_of_birth) {
      const d = new Date(user.date_of_birth);
      individual.dob = { day: d.getUTCDate(), month: d.getUTCMonth() + 1, year: d.getUTCFullYear() };
    }
    if (user.address_line1) {
      individual.address = {
        line1: user.address_line1,
        city: user.city || undefined,
        state: user.state || undefined,
        postal_code: user.zip_code || undefined,
        country: 'US',
      };
    }

    // Create Stripe Connect account with pre-filled data
    const account = await createConnectAccount(user.email, {
      userId: req.user.id,
      userName: `${user.first_name} ${user.last_name}`,
    }, individual);

    // Save account ID to user
    await query(
      'UPDATE users SET stripe_connect_account_id = $1 WHERE id = $2',
      [account.id, req.user.id]
    );

    res.status(201).json({
      accountId: account.id,
    });
  } catch (err) {
    console.error('Create connect account error:', err);
    res.status(500).json({ error: 'Failed to create Connect account' });
  }
});

// ============================================
// POST /api/users/me/connect-onboarding
// Get Stripe Connect onboarding link
// ============================================
router.post('/me/connect-onboarding', authenticate, requirePaymentsEnabled, requireVerified,
  body('returnUrl').optional().isURL(),
  async (req, res) => {
    const { returnUrl } = req.body;

    try {
      const result = await query(
        'SELECT stripe_connect_account_id FROM users WHERE id = $1',
        [req.user.id]
      );

      let accountId = result.rows[0]?.stripe_connect_account_id;

      // Create account if it doesn't exist
      if (!accountId) {
        const userResult = await query(
          'SELECT email, first_name, last_name, phone, date_of_birth, address_line1, city, state, zip_code FROM users WHERE id = $1',
          [req.user.id]
        );

        const user = userResult.rows[0];

        // Build individual object with verified data
        const individual = {};
        if (user.first_name) individual.first_name = user.first_name;
        if (user.last_name) individual.last_name = user.last_name;
        if (user.email) individual.email = user.email;
        if (user.phone) individual.phone = user.phone;
        if (user.date_of_birth) {
          const d = new Date(user.date_of_birth);
          individual.dob = { day: d.getUTCDate(), month: d.getUTCMonth() + 1, year: d.getUTCFullYear() };
        }
        if (user.address_line1) {
          individual.address = {
            line1: user.address_line1,
            city: user.city || undefined,
            state: user.state || undefined,
            postal_code: user.zip_code || undefined,
            country: 'US',
          };
        }

        const account = await createConnectAccount(user.email, {
          userId: req.user.id,
          userName: `${user.first_name} ${user.last_name}`,
        }, individual);

        await query(
          'UPDATE users SET stripe_connect_account_id = $1 WHERE id = $2',
          [account.id, req.user.id]
        );

        accountId = account.id;
      }

      // Create onboarding link
      const baseUrl = process.env.APP_URL || 'https://borrowhood.com';
      const accountLink = await createConnectAccountLink(
        accountId,
        `${baseUrl}/connect/refresh?userId=${req.user.id}`,
        returnUrl || `${baseUrl}/connect/return?userId=${req.user.id}`
      );

      res.json({
        url: accountLink.url,
        expiresAt: accountLink.expires_at,
      });
    } catch (err) {
      console.error('Create onboarding link error:', err);
      res.status(500).json({ error: 'Failed to create onboarding link' });
    }
  }
);

// ============================================
// GET /api/users/me/connect-balance
// Get Connect account balance (pending + available)
// ============================================
router.get('/me/connect-balance', authenticate, async (req, res) => {
  try {
    const user = await query(
      'SELECT stripe_connect_account_id FROM users WHERE id = $1',
      [req.user.id]
    );

    const connectId = user.rows[0]?.stripe_connect_account_id;
    if (!connectId) {
      return res.json({ pending: 0, available: 0, currency: 'usd' });
    }

    const balance = await stripe.balance.retrieve({
      stripeAccount: connectId,
    });

    const available = balance.available
      .filter(b => b.currency === 'usd')
      .reduce((sum, b) => sum + b.amount, 0);

    const pending = balance.pending
      .filter(b => b.currency === 'usd')
      .reduce((sum, b) => sum + b.amount, 0);

    res.json({
      available: available / 100,
      pending: pending / 100,
      currency: 'usd',
    });
  } catch (err) {
    console.error('Get Connect balance error:', err);
    res.status(500).json({ error: 'Failed to get balance' });
  }
});

// ============================================
// POST /api/users/me/connect-test-verify (TEST MODE ONLY)
// Force-verify Connect account in Stripe test mode
// ============================================
router.post('/me/connect-test-verify', authenticate, requirePaymentsEnabled, async (req, res) => {
  try {
    // Only allow in test mode
    if (!process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_')) {
      return res.status(403).json({ error: 'Only available in test mode' });
    }

    const result = await query(
      'SELECT stripe_connect_account_id FROM users WHERE id = $1',
      [req.user.id]
    );

    const connectId = result.rows[0]?.stripe_connect_account_id;
    if (!connectId) {
      return res.status(400).json({ error: 'No Connect account found. Set up payouts first.' });
    }

    // Update account with test data to pass verification
    await stripe.accounts.update(connectId, {
      tos_acceptance: {
        date: Math.floor(Date.now() / 1000),
        ip: req.ip || '127.0.0.1',
      },
      individual: {
        first_name: 'Test',
        last_name: 'User',
        dob: { day: 1, month: 1, year: 1990 },
        ssn_last_4: '0000',
        address: {
          line1: '123 Main St',
          city: 'San Francisco',
          state: 'CA',
          postal_code: '94111',
          country: 'US',
        },
      },
      external_account: {
        object: 'bank_account',
        country: 'US',
        currency: 'usd',
        routing_number: '110000000',
        account_number: '000123456789',
      },
    });

    // Re-fetch to confirm status
    const account = await stripe.accounts.retrieve(connectId);

    res.json({
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
    });
  } catch (err) {
    console.error('Test verify Connect error:', err);
    res.status(500).json({ error: err.message || 'Failed to verify Connect account' });
  }
});

// ============================================
// POST /api/users/me/retry-transfers
// Retry failed transfers for completed/returned rentals
// ============================================
router.post('/me/retry-transfers', authenticate, async (req, res) => {
  try {
    const userResult = await query(
      'SELECT stripe_connect_account_id FROM users WHERE id = $1',
      [req.user.id]
    );

    const connectId = userResult.rows[0]?.stripe_connect_account_id;
    if (!connectId) {
      return res.status(400).json({ error: 'No Connect account. Set up payouts first.' });
    }

    // Verify Connect account is active
    const account = await stripe.accounts.retrieve(connectId);
    if (!account.charges_enabled || !account.payouts_enabled) {
      return res.status(400).json({ error: 'Connect account is not fully verified yet.' });
    }

    // Find completed/returned transactions where lender wasn't paid
    const txns = await query(
      `SELECT id, lender_payout, stripe_payment_intent_id
       FROM borrow_transactions
       WHERE lender_id = $1
         AND status IN ('completed', 'returned', 'return_pending')
         AND lender_payout > 0
         AND (stripe_transfer_id IS NULL OR stripe_transfer_id = '')
         AND stripe_payment_intent_id IS NOT NULL`,
      [req.user.id]
    );

    let transferred = 0;
    let failed = 0;

    for (const txn of txns.rows) {
      try {
        const amountCents = Math.round(parseFloat(txn.lender_payout) * 100);

        // Get charge ID from payment intent for source_transaction
        const params = {
          amount: amountCents,
          currency: 'usd',
          destination: connectId,
          metadata: { transactionId: txn.id },
        };
        if (txn.stripe_payment_intent_id) {
          const pi = await stripe.paymentIntents.retrieve(txn.stripe_payment_intent_id);
          if (pi.latest_charge) {
            params.source_transaction = pi.latest_charge;
          }
        }

        const transfer = await stripe.transfers.create(params);

        await query(
          `UPDATE borrow_transactions SET stripe_transfer_id = $1, payment_status = 'completed' WHERE id = $2`,
          [transfer.id, txn.id]
        );

        transferred++;
      } catch (err) {
        console.error(`Transfer failed for txn ${txn.id}:`, err.message);
        failed++;
      }
    }

    res.json({
      found: txns.rows.length,
      transferred,
      failed,
    });
  } catch (err) {
    console.error('Retry transfers error:', err);
    res.status(500).json({ error: 'Failed to retry transfers' });
  }
});

// ============================================
// GET /api/users/:id/ratings
// Get user ratings
// ============================================
router.get('/:id/ratings', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT r.rating, r.comment, r.created_at,
              u.id as rater_id, u.first_name, u.last_name, u.display_name, u.profile_photo_url
       FROM ratings r
       JOIN users u ON r.rater_id = u.id
       WHERE r.ratee_id = $1 AND ${profileVisibleSql('r.ratee_id', '$2')} AND ${unblockedSql('u.id', '$2')}
       ORDER BY r.created_at DESC
       LIMIT 50`,
      [req.params.id, req.user.id]
    );

    res.json(result.rows.map(r => ({
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      rater: {
        id: r.rater_id,
        firstName: r.display_name || r.first_name,
        lastName: r.display_name ? '' : (r.last_name ? r.last_name.charAt(0) + '.' : ''),
        profilePhotoUrl: r.profile_photo_url,
      },
    })));
  } catch (err) {
    console.error('Get ratings error:', err);
    res.status(500).json({ error: 'Failed to get ratings' });
  }
});

// ============================================
// GET /api/users/:id
// Get user profile
// NOTE: Must be after all specific routes (/search, /suggested, /me/*, etc.)
// ============================================
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT id, first_name, last_name, display_name, profile_photo_url, bio,
              city, state, status, lender_rating as rating, lender_rating_count as rating_count,
              total_transactions, is_verified, created_at
       FROM users WHERE id = $1 AND ${profileVisibleSql('users.id', '$2')}`,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    const displayFirst = user.display_name || user.first_name;
    const displayLast = user.display_name ? '' : (user.last_name ? user.last_name.charAt(0) + '.' : '');
    res.json({
      id: user.id,
      firstName: displayFirst,
      lastName: displayLast,
      displayName: user.display_name || '',
      profilePhotoUrl: user.profile_photo_url,
      bio: user.bio,
      city: user.city,
      state: user.state,
      isVerified: user.is_verified || false,
      rating: parseFloat(user.rating) || 0,
      ratingCount: user.rating_count,
      endorsement: await endorsementSummary(user.id),
      totalTransactions: user.total_transactions,
      memberSince: user.created_at,
      friendship: await friendshipSummary(req.user.id, user.id),
    });
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// ============================================
// GET /api/users/:id/listings
// Get user's active listings
// ============================================
router.get('/:id/listings', authenticate, async (req, res) => {
  try {
    const profileOwnerId = req.params.id;

    // Own listings — return all
    if (profileOwnerId === req.user.id) {
      const result = await query(
        `SELECT l.id, l.title, l.condition, l.is_free, l.price_per_day,
                (SELECT url FROM listing_photos WHERE listing_id = l.id ORDER BY sort_order LIMIT 1) as photo_url
         FROM listings l
         WHERE l.owner_id = $1 AND l.status = 'active'
         ORDER BY l.created_at DESC
         LIMIT 20`,
        [profileOwnerId]
      );

      return res.json(result.rows.map(l => ({
        id: l.id,
        title: l.title,
        condition: l.condition,
        isFree: l.is_free,
        pricePerDay: l.price_per_day ? parseFloat(l.price_per_day) : null,
        photoUrl: l.photo_url,
      })));
    }

    // Profiles are reputation pages, not an inventory directory.
    return res.json([]);
  } catch (err) {
    console.error('Get user listings error:', err);
    res.status(500).json({ error: 'Failed to get listings' });
  }
});

// ============================================
// PATCH /api/users/me/toggle-payouts
// Admin: toggle payouts_enabled for testing
// ============================================
router.patch('/me/toggle-payouts', authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await query(
      'UPDATE users SET payouts_enabled = NOT payouts_enabled WHERE id = $1 RETURNING payouts_enabled',
      [req.user.id]
    );
    res.json({ payoutsEnabled: result.rows[0].payouts_enabled });
  } catch (err) {
    console.error('Toggle payouts error:', err);
    res.status(500).json({ error: 'Failed to toggle payouts' });
  }
});

export default router;
