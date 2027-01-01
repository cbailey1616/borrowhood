import { requirePickupConsent } from '../services/pickupConsent.js';
import { requireExchangeConsent } from '../services/legalConsent.js';
import { blockedExchangeItem, postWarning } from '../services/contentPolicy.js';
import { lockProjectItem } from '../services/projects.js';
import { endorsementState, submitEndorsement } from '../services/endorsements.js';
import { declineBorrow } from '../services/borrowDecline.js';
import { confirmBorrowPickup } from '../services/borrowPickup.js';
import { approveFreeBorrow } from '../services/borrowReservation.js';
import { cancelBorrow } from '../services/borrowCancellation.js';
import { givePickupMoreTime, pickupReviewState } from '../services/pickupFollowup.js';
import { canViewListing } from '../services/listingAccess.js';
import { ENABLE_PAYMENTS, REQUIRE_IDENTITY_VERIFICATION } from '../utils/constants.js';
import { Router } from 'express';
import { query, withTransaction } from '../utils/db.js';
import { authenticate, requireVerified, ENABLE_PAID_TIERS } from '../middleware/auth.js';
import { body, validationResult } from 'express-validator';
import {
  stripe,
  createPaymentIntent,
  getPaymentIntent,
  capturePaymentIntent,
  cancelPaymentIntent,
  createEphemeralKey,
  refundPayment,
} from '../services/stripe.js';
import { sendNotification } from '../services/notifications.js';
import { PLATFORM_FEE_PERCENT } from '../utils/constants.js';

const router = Router();

// SQL DATE stores the written day. Accept older clients' timestamps too,
// using that same day for duration, owner blocks and the saved request.
const borrowDate = field => body(field).optional()
  .isString().bail()
  .matches(/^(?!0000)\d{4}-\d{2}-\d{2}(?:$|[T ]\d)/)
  .isISO8601({ strict: true }).bail()
  .customSanitizer(value => value.slice(0, 10));

// ============================================
// POST /api/transactions
// Request to borrow an item
// ============================================
router.post('/', authenticate, requireExchangeConsent,
  body('listingId').isUUID(),
  body('projectItemId').optional().isUUID(),
  borrowDate('startDate'),
  borrowDate('endDate'),
  body('message').optional().isLength({ max: 500 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { listingId, startDate, endDate, message } = req.body;
    let acquiredPaymentLock = false;

    try {
      if (!await canViewListing(listingId, req.user.id)) return res.status(404).json({ error: 'Listing not found' });
      // Get listing details with lender's city
      const listing = await query(
        `SELECT l.*, u.stripe_connect_account_id as lender_stripe_id, u.city as lender_city
         FROM listings l
         JOIN users u ON l.owner_id = u.id
         WHERE l.id = $1`,
        [listingId]
      );

      if (listing.rows.length === 0) {
        return res.status(404).json({ error: 'Listing not found' });
      }

      const item = listing.rows[0];
      if (blockedExchangeItem(item.title, item.description)) return res.status(422).json(postWarning);
      if (!ENABLE_PAYMENTS && (!item.is_free || Number(item.price_per_day) > 0 || Number(item.deposit_amount) > 0)) {
        return res.status(409).json({ code: 'LISTING_REQUIRES_UPDATE', error: 'The owner must update this listing to free borrowing with no deposit before you can request it.' });
      }
      const isGiveaway = ['giveaway', 'sell'].includes(item.listing_type);
      if (isGiveaway && item.direct_fee?.unit === 'flat' && req.body.salePrice !== Number(item.direct_fee.amount)) {
        return res.status(409).json({ error: 'This item is for sale. Update Borrowhood and reopen the listing to review its current price before requesting it.' });
      }

      // Giveaways don't need dates
      if (!isGiveaway && (!startDate || !endDate)) {
        return res.status(400).json({ error: 'Start and end dates are required for borrow requests' });
      }

      const isPaidRental = !isGiveaway && parseFloat(item.price_per_day) > 0;

      if (item.owner_id === req.user.id) {
        return res.status(400).json({ error: 'Cannot borrow your own item' });
      }

      if (!item.is_available || item.status !== 'active') {
        return res.status(400).json({ error: 'Item not available' });
      }

      // Giveaways: no dates, no pricing
      let rentalDays = 0;
      let dailyRate = 0;
      let rentalFee = 0;
      let depositAmount = 0;
      let platformFee = 0;
      let lenderPayout = 0;
      let totalChargeCents = 0;

      if (!isGiveaway) {
        // ISO date-only strings parse at UTC midnight, even across clock changes.
        rentalDays = (Date.parse(endDate) - Date.parse(startDate)) / 86400000;

        if (!Number.isFinite(rentalDays) || rentalDays < 1 || rentalDays < item.min_duration || rentalDays > item.max_duration) {
          return res.status(400).json({
            error: `Duration must be between ${item.min_duration} and ${item.max_duration} days`
          });
        }

        // Calculate pricing
        dailyRate = parseFloat(item.price_per_day) || 0;
        rentalFee = dailyRate * rentalDays;
        depositAmount = parseFloat(item.deposit_amount) || 0;
        platformFee = rentalFee * PLATFORM_FEE_PERCENT;
        lenderPayout = rentalFee - platformFee;

        // Calculate total charge in cents
        totalChargeCents = Math.round((rentalFee + depositAmount) * 100);
      }

      // Atomically mark item unavailable to prevent race conditions
      // Only lock for paid rentals (authorization hold prevents double-booking)
      // Free rentals + giveaways stay available until the lender approves
      const requiresPayment = totalChargeCents >= 50;
      if (requiresPayment && req.body.projectItemId) return res.status(400).json({error:'Projects currently support free borrowing.'});
      if (requiresPayment) {
        const lockResult = await query(
          `UPDATE listings SET is_available = false WHERE id = $1 AND is_available = true RETURNING id`,
          [item.id]
        );
        if (lockResult.rows.length === 0) {
          return res.status(400).json({ error: 'Item was just borrowed by someone else' });
        }
        acquiredPaymentLock = true;
      }

      // Create transaction
      const insertBorrow = execute => execute(
        `INSERT INTO borrow_transactions (
          listing_id, borrower_id, lender_id,
          requested_start_date, requested_end_date,
          rental_days, daily_rate, rental_fee, deposit_amount,
          platform_fee, lender_payout, borrower_message
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING id`,
        [
          listingId, req.user.id, item.owner_id,
          isGiveaway ? new Date().toISOString() : startDate, isGiveaway ? new Date().toISOString() : endDate,
          rentalDays, dailyRate, rentalFee, depositAmount,
          platformFee, lenderPayout, message
        ]
      );

      const result = requiresPayment ? await insertBorrow(query) : await withTransaction(async client => {
        // Serialize free requests with approvals on this item's inventory row.
        const { rows:[current] } = await client.query('SELECT is_available,status FROM listings WHERE id=$1 FOR UPDATE', [listingId]);
        if (!current?.is_available || current.status !== 'active') throw Object.assign(new Error('This item was just reserved. Please refresh.'), { status:409 });
        if (!isGiveaway) {
          const blocked = await client.query(`SELECT 1 FROM listing_availability WHERE listing_id=$1 AND is_available=false
            AND start_date <= $3 AND end_date >= $2 LIMIT 1`, [listingId, startDate, endDate]);
          if (blocked.rows.length) throw Object.assign(new Error('The owner has marked these dates unavailable. Choose different dates.'), { status:409 });
        }
        const duplicate = await client.query(`SELECT id FROM borrow_transactions WHERE listing_id=$1 AND borrower_id=$2
          AND status IN ('pending','approved','paid','picked_up','return_pending') LIMIT 1`, [listingId,req.user.id]);
        if (duplicate.rows.length) throw Object.assign(new Error('You already have a request for this item.'), { status:409 });
        if (req.body.projectItemId) await lockProjectItem(client, req.body.projectItemId, req.user.id);
        const created = await insertBorrow(client.query.bind(client));
        if (req.body.projectItemId) await client.query('UPDATE borrow_project_items SET transaction_id=$2 WHERE id=$1', [req.body.projectItemId,created.rows[0].id]);
        return created;
      });
      const transactionId = result.rows[0].id;

      // If the borrower included a message, auto-create a DM conversation so the
      // lender can reply immediately (instead of the message being trapped on the transaction)
      if (message && message.trim()) {
        try {
          // Find existing conversation between these users, or create one
          let conversationId;
          const existingConv = await query(
            `SELECT id FROM conversations
             WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)
             ORDER BY created_at ASC LIMIT 1`,
            [req.user.id, item.owner_id]
          );

          if (existingConv.rows.length > 0) {
            conversationId = existingConv.rows[0].id;
            // Update listing context if the conversation doesn't have one
            await query(
              'UPDATE conversations SET listing_id = $1 WHERE id = $2 AND listing_id IS NULL',
              [listingId, conversationId]
            );
          } else {
            const newConv = await query(
              'INSERT INTO conversations (user1_id, user2_id, listing_id) VALUES ($1, $2, $3) RETURNING id',
              [req.user.id, item.owner_id, listingId]
            );
            conversationId = newConv.rows[0].id;
          }

          // Insert the borrower's message as the first DM
          await query(
            'INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3)',
            [conversationId, req.user.id, message.trim()]
          );
        } catch (msgErr) {
          // Non-critical — log but don't fail the transaction
          console.error('Failed to create DM from borrow request message:', msgErr);
        }
      }

      // Free rental / giveaway (no fee + no deposit, or below Stripe minimum) — no payment needed
      if (totalChargeCents < 50) {
        // Notify owner immediately — no payment step to wait for
        await sendNotification(item.owner_id, isGiveaway ? 'giveaway_claim' : 'borrow_request', {
          isSale: item.listing_type === 'sell',
          borrowerName: req.user.display_name || req.user.first_name,
          itemTitle: item.title,
          transactionId,
          listingId,
          fromUserId: req.user.id,
        });
        return res.status(201).json({ id: transactionId, freeRental: true, isGiveaway });
      }

      // Paid rental — don't notify lender yet, wait until payment is confirmed via webhook

      // Paid rental — create PaymentIntent upfront with manual capture (authorization hold)
      const borrowerInfo = await query(
        'SELECT stripe_customer_id, email FROM users WHERE id = $1',
        [req.user.id]
      );

      let customerId = borrowerInfo.rows[0]?.stripe_customer_id;

      // Create Stripe customer if needed
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: borrowerInfo.rows[0].email,
          metadata: { userId: req.user.id },
        });
        customerId = customer.id;
        await query(
          'UPDATE users SET stripe_customer_id = $1 WHERE id = $2',
          [customerId, req.user.id]
        );
      }

      let paymentIntent;
      try {
        paymentIntent = await createPaymentIntent({
          amount: totalChargeCents,
          customerId,
          metadata: { transaction_id: transactionId },
        });
      } catch (stripeErr) {
        // Release item lock and delete orphaned transaction
        await query('UPDATE listings SET is_available = true WHERE id = $1', [listingId]);
        await query('DELETE FROM borrow_transactions WHERE id = $1', [transactionId]);
        console.error('Stripe PaymentIntent creation failed:', stripeErr);
        return res.status(500).json({ error: 'Payment setup failed. Please try again.' });
      }

      // Store PI on the transaction
      await query(
        'UPDATE borrow_transactions SET stripe_payment_intent_id = $1 WHERE id = $2',
        [paymentIntent.id, transactionId]
      );

      let ephemeralKey;
      try {
        ephemeralKey = await createEphemeralKey(customerId, '2024-06-20');
      } catch (keyErr) {
        await query('UPDATE listings SET is_available = true WHERE id = $1', [listingId]);
        await query('DELETE FROM borrow_transactions WHERE id = $1', [transactionId]);
        console.error('Ephemeral key creation failed:', keyErr);
        return res.status(500).json({ error: 'Payment setup failed. Please try again.' });
      }

      res.status(201).json({
        id: transactionId,
        clientSecret: paymentIntent.client_secret,
        ephemeralKey: ephemeralKey.secret,
        customerId,
      });
    } catch (err) {
      if (err.code === 'P0001' && err.message?.startsWith('Borrowing is paused.')) return res.status(403).json({ error: err.message });
      console.error('Create transaction error:', err);
      // Release item lock on any unhandled error
      if (acquiredPaymentLock && req.body.listingId) {
        await query('UPDATE listings SET is_available = true WHERE id = $1', [req.body.listingId]).catch(() => {});
      }
      res.status(err.status || 500).json({ error: err.status ? err.message : 'Failed to create borrow request' });
    }
  }
);

// Only expose the reply state here. Details, photos and notes stay in Return Help.
const returnReportColumns = `rr.status AS report_status, rr.response_due_at AS report_due_at,
  rr.response_at IS NOT NULL AS report_responded, rr.resolved_at IS NOT NULL AS report_resolved,
  rr.appeal_status AS report_appeal`;
const returnReportSummary = t => t.report_status ? {
  status: t.report_status,
  responseDueAt: t.report_due_at,
  responded: t.report_responded,
  resolved: t.report_resolved,
  appealStatus: t.report_appeal,
} : null;

// Keep the default history response for existing apps. The compact lists must
// include pending queues, authorized returns and unresolved borrower reports.
// Chat still references picked-up transfers, so include those in active reads.
const activeExchangeSql = `t.status IN ('pending','approved','paid','picked_up','return_pending','disputed')
  OR (t.status = 'returned' AND t.payment_status = 'authorized')
  OR (t.borrower_id = $1 AND rr.status = 'open' AND rr.response_at IS NULL AND rr.resolved_at IS NULL)`;

// ============================================
// GET /api/transactions
// Get user's transactions
// ============================================
router.get('/', authenticate, async (req, res) => {
  const { role, status } = req.query; // role: 'borrower' or 'lender'

  try {
    let whereClause = '';
    const params = [req.user.id];

    if (role === 'borrower') {
      whereClause = 't.borrower_id = $1';
    } else if (role === 'lender') {
      whereClause = 't.lender_id = $1';
    } else {
      whereClause = '(t.borrower_id = $1 OR t.lender_id = $1)';
    }

    if (status && status !== 'all') {
      params.push(status);
      whereClause += ` AND t.status = $${params.length}`;
    }

    const { view } = req.query;
    const compact = ['home', 'active', 'inbox'].includes(view);
    if (compact) {
      // Inbox also uses closed exchanges to render historical notification
      // status and destinations. This condition never widens the role filter.
      const history = view === 'inbox'
        ? ' OR t.id IN (SELECT transaction_id FROM notifications WHERE user_id = $1 AND transaction_id IS NOT NULL)'
        : '';
      whereClause += ` AND (${activeExchangeSql}${history})`;
    }

    const result = await query(
      `SELECT t.id, t.listing_id, t.borrower_id, t.lender_id, t.status, t.created_at,
              t.requested_start_date, t.requested_end_date, t.actual_pickup_at, t.pickup_review_at,
              t.payment_status, t.rental_days, t.rental_fee, t.deposit_amount, ${returnReportColumns},
              l.title as listing_title, l.listing_type, l.direct_fee,
              ${view === 'home' ? '' : '(SELECT url FROM listing_photos WHERE listing_id = l.id ORDER BY sort_order LIMIT 1) as photo_url,'}
              ${compact ? '' : 'b.profile_photo_url AS borrower_photo, lnd.profile_photo_url AS lender_photo,'}
              COALESCE(b.display_name, b.first_name) as borrower_first_name,
              CASE WHEN b.display_name IS NOT NULL THEN '' ELSE b.last_name END as borrower_last_name,
              b.is_verified AS borrower_verified,
              COALESCE(lnd.display_name, lnd.first_name) as lender_first_name,
              CASE WHEN lnd.display_name IS NOT NULL THEN '' ELSE lnd.last_name END as lender_last_name,
              lnd.is_verified AS lender_verified,
              (SELECT id FROM disputes WHERE transaction_id = t.id ORDER BY created_at DESC LIMIT 1) AS dispute_id
       FROM borrow_transactions t
       JOIN listings l ON t.listing_id = l.id
       JOIN users b ON t.borrower_id = b.id
       JOIN users lnd ON t.lender_id = lnd.id
       LEFT JOIN return_reports rr ON rr.transaction_id = t.id
       WHERE ${whereClause}
       ORDER BY t.created_at DESC`,
      params
    );

    res.json(result.rows.map(t => ({
      id: t.id,
      status: t.status,
      listingType: t.listing_type || 'lend',
      directFee: t.direct_fee || null,
      listing: {
        id: t.listing_id,
        title: t.listing_title,
        photoUrl: t.photo_url,
      },
      borrower: {
        id: t.borrower_id,
        firstName: t.borrower_first_name,
        lastName: t.borrower_last_name,
        profilePhotoUrl: t.borrower_photo,
        isVerified: t.borrower_verified === true,
      },
      lender: {
        id: t.lender_id,
        firstName: t.lender_first_name,
        lastName: t.lender_last_name,
        profilePhotoUrl: t.lender_photo,
        isVerified: t.lender_verified === true,
      },
      startDate: t.requested_start_date,
      endDate: t.requested_end_date,
      actualPickupAt: t.actual_pickup_at,
      returnReport: returnReportSummary(t),
      pickupReview: pickupReviewState(t, req.user.id),
      paymentStatus: t.payment_status || null,
      hasDispute: !!t.dispute_id,
      disputeId: t.dispute_id || null,
      rentalDays: t.rental_days,
      rentalFee: parseFloat(t.rental_fee),
      depositAmount: parseFloat(t.deposit_amount),
      isBorrower: t.borrower_id === req.user.id,
      createdAt: t.created_at,
    })));
  } catch (err) {
      if (err.code === 'P0001' && err.message?.startsWith('Borrowing is paused.')) return res.status(403).json({ error: err.message });
    console.error('Get transactions error:', err);
    res.status(500).json({ error: 'Failed to get transactions' });
  }
});

// ============================================
// GET /api/transactions/:id
// Get transaction details
// ============================================
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT t.*, ${returnReportColumns},
              (SELECT COUNT(*) FROM borrow_transactions q
                WHERE t.status='pending' AND q.listing_id=t.listing_id AND q.status='pending'
                  AND (q.created_at,q.id) < (t.created_at,t.id)) AS queue_ahead,
              EXISTS(SELECT 1 FROM borrow_transactions q
                WHERE t.status='pending' AND q.listing_id=t.listing_id AND q.status='pending'
                  AND q.id<>t.id) AS queue_has_other_requests,
              EXISTS(SELECT 1 FROM safety_reports sr WHERE sr.content_type='exchange'
                AND sr.content_id=t.id AND sr.reporter_id=$2 AND sr.reason='Item was damaged') AS damage_submitted,
              l.title as listing_title, l.description as listing_description,
              l.condition as listing_condition, l.listing_type, l.direct_fee,
              (SELECT array_agg(url ORDER BY sort_order) FROM listing_photos WHERE listing_id = l.id) as photos,
              (SELECT EXISTS(SELECT 1 FROM disputes WHERE transaction_id = t.id)) as has_dispute,
              (SELECT id FROM disputes WHERE transaction_id = t.id ORDER BY created_at DESC LIMIT 1) as dispute_id,
              (SELECT status FROM disputes WHERE transaction_id = t.id ORDER BY created_at DESC LIMIT 1) as dispute_status,
              COALESCE(b.display_name, b.first_name) as borrower_first_name,
              CASE WHEN b.display_name IS NOT NULL THEN '' ELSE b.last_name END as borrower_last_name,
              b.profile_photo_url as borrower_photo, b.rating as borrower_rating, b.rating_count as borrower_rating_count,
              COALESCE(lnd.display_name, lnd.first_name) as lender_first_name,
              CASE WHEN lnd.display_name IS NOT NULL THEN '' ELSE lnd.last_name END as lender_last_name,
              lnd.profile_photo_url as lender_photo,
              (b.email LIKE '%@deleted.borrowhood.com' OR lnd.email LIKE '%@deleted.borrowhood.com'
                OR EXISTS(SELECT 1 FROM user_blocks ub WHERE (ub.user_id=t.borrower_id AND ub.blocked_id=t.lender_id)
                  OR (ub.user_id=t.lender_id AND ub.blocked_id=t.borrower_id))) AS contact_unavailable
       FROM borrow_transactions t
       JOIN listings l ON t.listing_id = l.id
       JOIN users b ON t.borrower_id = b.id
       JOIN users lnd ON t.lender_id = lnd.id
       LEFT JOIN return_reports rr ON rr.transaction_id = t.id
       WHERE t.id = $1 AND (t.borrower_id = $2 OR t.lender_id = $2)`,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const t = result.rows[0];

    // Fetch current user's rating for this transaction
    const myRatingResult = await query(
      'SELECT rating, comment FROM ratings WHERE transaction_id = $1 AND rater_id = $2',
      [req.params.id, req.user.id]
    );
    const myRatingRow = myRatingResult.rows[0] || null;

    res.json({
      id: t.id,
      status: t.status,
      listingType: t.listing_type || 'lend',
      directFee: t.direct_fee || null,
      listing: {
        id: t.listing_id,
        title: t.listing_title,
        description: t.listing_description,
        condition: t.listing_condition,
        photos: t.photos || [],
      },
      borrower: {
        id: t.borrower_id,
        firstName: t.borrower_first_name,
        lastName: t.borrower_last_name,
        profilePhotoUrl: t.borrower_photo,
        rating: parseFloat(t.borrower_rating) || 0,
        ratingCount: t.borrower_rating_count,
      },
      lender: {
        id: t.lender_id,
        firstName: t.lender_first_name,
        lastName: t.lender_last_name,
        profilePhotoUrl: t.lender_photo,
      },
      startDate: t.requested_start_date,
      endDate: t.requested_end_date,
      actualPickupAt: t.actual_pickup_at,
      returnReport: returnReportSummary(t),
      pickupReview: pickupReviewState(t, req.user.id),
      actualReturnAt: t.actual_return_at,
      damageSubmitted: !!t.damage_submitted,
      contactUnavailable: !!t.contact_unavailable,
      rentalDays: t.rental_days,
      dailyRate: parseFloat(t.daily_rate),
      rentalFee: parseFloat(t.rental_fee),
      depositAmount: parseFloat(t.deposit_amount),
      platformFee: parseFloat(t.platform_fee),
      lenderPayout: parseFloat(t.lender_payout),
      conditionAtPickup: t.condition_at_pickup,
      conditionAtReturn: t.condition_at_return,
      conditionNotes: t.condition_notes,
      borrowerMessage: t.borrower_message,
      lenderResponse: t.lender_response,
      paymentStatus: t.payment_status || null,
      isBorrower: t.borrower_id === req.user.id,
      isLender: t.lender_id === req.user.id,
      endorsement: await endorsementState(t.id, req.user.id),
      queue: t.status === 'pending' ? { aheadCount: t.queue_ahead == null ? null : Number(t.queue_ahead), hasOtherRequests: t.queue_has_other_requests === true, waiting: !t.stripe_payment_intent_id && !(await query('SELECT is_available FROM listings WHERE id=$1', [t.listing_id])).rows[0]?.is_available } : null,
      myRating: myRatingRow ? { rating: myRatingRow.rating, comment: myRatingRow.comment } : null,
      hasDispute: t.has_dispute || false,
      disputeId: t.dispute_id || null,
      disputeStatus: t.dispute_status || null,
      createdAt: t.created_at,
    });
  } catch (err) {
      if (err.code === 'P0001' && err.message?.startsWith('Borrowing is paused.')) return res.status(403).json({ error: err.message });
    console.error('Get transaction error:', err);
    res.status(500).json({ error: 'Failed to get transaction' });
  }
});

// ============================================
// POST /api/transactions/:id/approve
// Lender approves borrow request — captures the borrower's existing payment hold
// ============================================
router.post('/:id/approve', authenticate, requireExchangeConsent,
  body('response').optional().isLength({ max: 500 }),
  async (req, res) => {
    const { response } = req.body;

    try {
      const txn = await query(
        `SELECT bt.*, l.title AS item_title, l.description AS item_description FROM borrow_transactions bt
         JOIN listings l ON l.id = bt.listing_id
         WHERE bt.id = $1 AND bt.lender_id = $2`,
        [req.params.id, req.user.id]
      );

      if (txn.rows.length === 0) {
        return res.status(404).json({ error: 'Transaction not found or not pending' });
      }

      const t = txn.rows[0];

      if (t.status === 'pending' && blockedExchangeItem(t.item_title, t.item_description)) {
        return res.status(422).json(postWarning);
      }

      // Free rental — no payment to capture
      if (!t.stripe_payment_intent_id) {
        const approval = await approveFreeBorrow(t.id, req.user.id, response);
        if (!approval) {
          return res.status(409).json({ error: 'This request or item changed. Refresh before approving.' });
        }

        if (!approval.alreadyApproved) await sendNotification(t.borrower_id, 'request_approved', {
          transactionId: t.id,
          listingId: t.listing_id,
          fromUserId: t.lender_id,
          lenderName: req.user.display_name || req.user.first_name || 'your neighbor',
          itemTitle: t.item_title,
        });

        return res.json({ success: true, freeRental: true });
      }

      if (t.status !== 'pending') return res.status(409).json({ error: 'This request is no longer pending.' });

      // Paid rental — verify payment was authorized before capturing
      const pi = await getPaymentIntent(t.stripe_payment_intent_id);
      if (pi.status !== 'requires_capture') {
        return res.status(400).json({
          error: 'The borrower hasn\'t completed their payment yet. They need to finish checkout before you can approve.',
        });
      }

      // Stripe authorization holds expire after 7 days — warn before it's too late
      const piAgeDays = (Date.now() - pi.created * 1000) / (1000 * 60 * 60 * 24);
      if (piAgeDays > 6) {
        return res.status(400).json({
          error: 'This request has nearly expired. The borrower must resubmit their payment.',
          code: 'AUTHORIZATION_EXPIRING',
        });
      }

      try {
        await capturePaymentIntent(t.stripe_payment_intent_id);
      } catch (captureErr) {
        console.error('Payment capture failed:', captureErr.message);
        await query('UPDATE listings SET is_available = true WHERE id = $1', [t.listing_id]);
        return res.status(500).json({
          error: 'Payment capture failed. The authorization may have expired. Please ask the borrower to resubmit.',
        });
      }

      await query(
        `UPDATE borrow_transactions
         SET status = 'paid', accepted_at = COALESCE(accepted_at, NOW()), lender_response = $1, payment_status = 'captured'
         WHERE id = $2`,
        [response, req.params.id]
      );

      await query(
        'UPDATE listings SET is_available = false WHERE id = $1',
        [t.listing_id]
      );

      await sendNotification(t.borrower_id, 'request_approved', {
        transactionId: t.id,
        listingId: t.listing_id,
        fromUserId: t.lender_id,
        lenderName: req.user.display_name || req.user.first_name || 'your neighbor',
        itemTitle: t.item_title,
      });

      res.json({ success: true });
    } catch (err) {
      if (err.code === 'P0001' && err.message?.startsWith('Borrowing is paused.')) return res.status(403).json({ error: err.message });
      console.error('Approve transaction error:', err);
      res.status(500).json({ error: `Failed to approve request: ${err.message}` });
    }
  }
);

// ============================================
// POST /api/transactions/:id/decline
// Lender declines borrow request — cancels payment hold
// ============================================
router.post('/:id/decline', authenticate,
  body('reason').optional().isLength({ max: 500 }),
  declineBorrow
);

// ============================================
// POST /api/transactions/:id/confirm-payment
// Borrower confirms PaymentSheet completed — verifies authorization hold
// Called after borrower submits request and completes payment upfront
// ============================================
router.post('/:id/confirm-payment', authenticate, async (req, res) => {
  try {
    const txn = await query(
      `SELECT * FROM borrow_transactions
       WHERE id = $1 AND borrower_id = $2 AND status = 'pending'`,
      [req.params.id, req.user.id]
    );

    if (txn.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found or not pending' });
    }

    const t = txn.rows[0];

    if (!t.stripe_payment_intent_id) {
      return res.json({ success: true }); // Free rental, no payment needed
    }

    // Verify the PaymentIntent has an authorization hold
    const pi = await getPaymentIntent(t.stripe_payment_intent_id);

    if (pi.status === 'requires_capture') {
      // Hold is in place — mark payment as authorized, keep status pending for lender review
      await query(
        `UPDATE borrow_transactions SET payment_status = 'authorized' WHERE id = $1`,
        [req.params.id]
      );

      // Now that payment is authorized, notify the lender of the borrow request
      const listing = await query(
        'SELECT title FROM listings WHERE id = $1',
        [t.listing_id]
      );
      const borrower = await query(
        'SELECT first_name, display_name FROM users WHERE id = $1',
        [t.borrower_id]
      );
      await sendNotification(t.lender_id, 'borrow_request', {
        borrowerName: borrower.rows[0]?.display_name || borrower.rows[0]?.first_name,
        itemTitle: listing.rows[0]?.title,
        transactionId: t.id,
        listingId: t.listing_id,
        fromUserId: t.borrower_id,
      });

      return res.json({ success: true });
    }

    if (pi.status === 'requires_payment_method' || pi.status === 'requires_confirmation') {
      return res.json({
        requiresPayment: true,
        clientSecret: pi.client_secret,
      });
    }

    // PI already captured or in another terminal state
    await query(
      `UPDATE borrow_transactions SET payment_status = $1 WHERE id = $2`,
      [pi.status, req.params.id]
    );

    res.json({ success: true });
  } catch (err) {
      if (err.code === 'P0001' && err.message?.startsWith('Borrowing is paused.')) return res.status(403).json({ error: err.message });
    console.error('Confirm payment error:', err);
    res.status(500).json({ error: 'Failed to confirm payment' });
  }
});

// ============================================
// POST /api/transactions/:id/cancel
// Either participant can cancel before pickup
// ============================================
router.post('/:id/cancel', authenticate, cancelBorrow);

router.post('/:id/pickup-extension', authenticate,
  body('reviewAt').isISO8601({ strict: true }), givePickupMoreTime);

// ============================================
// POST /api/transactions/:id/pickup
// Borrower confirms pickup; retries acknowledge the same handoff
// ============================================
router.post('/:id/pickup', authenticate, requirePickupConsent,
  body('condition').optional().isIn(['like_new', 'good', 'fair', 'worn']),
  confirmBorrowPickup({ borrowerOnly: true })
);

// ============================================
// POST /api/transactions/:id/rate
// Rate the other party
// ============================================
router.post('/:id/rate', authenticate,
  body('rating').isInt({ min: 1, max: 5 }),
  body('comment').optional().isLength({ max: 500 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { rating, comment } = req.body;

    try {
      const txn = await query(
        'SELECT * FROM borrow_transactions WHERE id = $1',
        [req.params.id]
      );

      if (txn.rows.length === 0) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      const t = txn.rows[0];

      if (!['returned', 'completed'].includes(t.status)) {
        return res.status(400).json({ error: 'Cannot rate until transaction is complete' });
      }

      const isBorrower = t.borrower_id === req.user.id;
      const isLender = t.lender_id === req.user.id;

      if (!isBorrower && !isLender) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const rateeId = isBorrower ? t.lender_id : t.borrower_id;
      const isLenderRating = isBorrower; // Borrower rates the lender

      await query(
        `INSERT INTO ratings (transaction_id, rater_id, ratee_id, rating, comment, is_lender_rating)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (transaction_id, rater_id) DO UPDATE
         SET rating = $4, comment = $5`,
        [t.id, req.user.id, rateeId, rating, comment, isLenderRating]
      );

      // Check if both parties have rated
      const ratings = await query(
        'SELECT COUNT(*) FROM ratings WHERE transaction_id = $1',
        [t.id]
      );

      if (parseInt(ratings.rows[0].count) >= 2) {
        await query(
          'UPDATE borrow_transactions SET status = $1 WHERE id = $2',
          ['completed', t.id]
        );
      }

      await sendNotification(rateeId, 'rating_received', {
        transactionId: t.id,
        rating,
      });

      res.json({ success: true });
    } catch (err) {
      if (err.code === 'P0001' && err.message?.startsWith('Borrowing is paused.')) return res.status(403).json({ error: err.message });
      console.error('Rate transaction error:', err);
      res.status(500).json({ error: 'Failed to submit rating' });
    }
  }
);

router.post('/:id/endorse', authenticate, async (req, res) => {
  if (typeof req.body.positive !== 'boolean' && req.body.positive !== null) return res.status(400).json({ error: 'Choose thumbs up, neutral, or thumbs down.' });
  try {
    const result = await submitEndorsement(req.params.id, req.user.id, req.body.positive);
    return res.status(result.status || 200).json(result);
  } catch { return res.status(500).json({ error: 'Could not save your feedback. Please try again.' }); }
});

export default router;
