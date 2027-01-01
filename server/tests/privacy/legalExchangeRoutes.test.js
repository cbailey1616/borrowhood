import { it, expect, vi, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';

// Exercise real Express routes. Stop at the consent boundary and verify
// authority, correct gate selection and absence of writes before a 428.
vi.mock('../../src/middleware/auth.js', () => ({
  authenticate: (req, res, next) => {
    if (!req.headers['x-member']) return res.sendStatus(401);
    req.user = { id: req.headers['x-member'] };
    next();
  },
  requireVerified: (_req, _res, next) => next(), ENABLE_PAID_TIERS: false,
}));
vi.mock('../../src/services/legalConsent.js', () => ({
  TERMS_VERSION: '2027-01-v1',
  legalEnabled: () => true,
  requireTermsConsent: (req, res) => res.status(428).json({ gate: 'terms', id: req.user.id }),
  requireExchangeConsent: (req, res, next) => req.user.id === 'accepted'
    ? next() : res.status(428).json({ gate: 'exchange', id: req.user.id }),
}));
vi.mock('../../src/utils/db.js', () => ({
  query: vi.fn(async () => ({ rows: [] })),
  withTransaction: vi.fn(async callback => callback({ query: async () => ({ rows: [] }) })),
}));
vi.mock('../../src/services/privatePhotos.js', () => ({ ownedPhotoReferences: vi.fn(), readOwnedPhoto: vi.fn() }));
vi.mock('../../src/services/stripe.js', () => ({ stripe: {} }));
vi.mock('../../src/services/imageAnalysis.js', () => ({ analyzeItemImage: vi.fn() }));
vi.mock('../../src/services/notifications.js', () => ({ sendNotification: vi.fn(), sendBulkNotification: vi.fn() }));
import { query, withTransaction } from '../../src/utils/db.js';
import transactions from '../../src/routes/transactions.js';
import rentals from '../../src/routes/rentals.js';
import library from '../../src/routes/library.js';
import bundles from '../../src/routes/bundles.js';
import listings from '../../src/routes/listings.js';
import requests from '../../src/routes/requests.js';

const app = express();
app.use(express.json());
for (const [name, route] of Object.entries({ transactions, rentals, library, bundles, listings, requests })) {
  app.use('/' + name, route);
}
beforeEach(() => vi.clearAllMocks());
it.each([
  ['post', '/transactions', 'exchange'],
  ['post', '/transactions/id/approve', 'exchange'],
  ['post', '/rentals/id/approve', 'exchange'],
  ['post', '/transactions/id/pickup', 'exchange'],
  ['post', '/rentals/id/pickup', 'exchange'],
  ['post', '/requests/id/offers', 'exchange'],
  ['post', '/library/donate', 'exchange'],
  ['post', '/library/id/checkout', 'exchange'],
  ['post', '/listings', 'exchange', { requestMatchId: 'id' }],
  ['post', '/listings', 'terms'],
  ['post', '/requests', 'terms'],
  ['post', '/requests/id/renew', 'terms'],
  ['post', '/bundles', 'terms'],
  ['patch', '/listings/id', 'terms', { status: 'active' }],
  ['patch', '/requests/id', 'terms', { status: 'open' }],
])('%s %s checks authentication then %s consent before writes', async (method, path, gate, data = {}) => {
  await request(app)[method](path).send(data).expect(401);
  await request(app)[method](path).set('x-member', 'member').send(data).expect(428, { gate, id: 'member' });
  if (path.endsWith('/pickup')) {
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0]).toMatch(/^SELECT 1 FROM borrow_transactions/);
  } else expect(query).not.toHaveBeenCalled();
  expect(withTransaction).not.toHaveBeenCalled();
});

it.each([
  ['post', '/transactions/id/cancel', 404],
  ['post', '/rentals/id/cancel', 404],
  ['post', '/library/id/return', 404],
  ['post', '/rentals/id/return', 404, { condition: 'good' }],
  ['post', '/rentals/id/decline', 404],
  ['post', '/transactions/id/decline', 404],
  ['patch', '/listings/id', 404, { status: 'paused' }],
  ['patch', '/requests/id', 404, { status: 'closed' }],
  ['patch', '/requests/id', 404, { status: 'fulfilled' }],
])('%s %s reaches normal lookup without a consent prompt', async (method, path, code, body = {}) => {
  await request(app)[method](path).set('x-member', 'member').send(body).expect(code);
  expect(query.mock.calls.length + withTransaction.mock.calls.length).toBeGreaterThan(0);
});

const listingId = '11111111-1111-4111-8111-111111111111';
it('blocks an existing unsafe listing before inserting a transaction or reserving inventory', async () => {
  query.mockResolvedValueOnce({ rows: [{ id: listingId }] })
    .mockResolvedValueOnce({ rows: [{ title: 'Car seat', owner_id: 'other' }] });
  await request(app).post('/transactions').set('x-member', 'accepted').send({ listingId }).expect(422);
  expect(query).toHaveBeenCalledTimes(2);
  expect(withTransaction).not.toHaveBeenCalled();
});

it('stops a private share of unsafe inventory after checking access and before writing or notifying', async () => {
  query.mockResolvedValueOnce({ rows: [{ user_id: 'other', accepting_offers: true }] })
    .mockResolvedValueOnce({ rows: [{ title: 'Climbing rope' }] });
  await request(app).post('/requests/id/offers').set('x-member', 'accepted').send({ listingId }).expect(422);
  expect(query).toHaveBeenCalledTimes(2);
  expect(withTransaction).not.toHaveBeenCalled();
});

it.each(['transactions', 'rentals'])('prevents %s approval of a prohibited item on a legacy request', async path => {
  query.mockResolvedValueOnce({ rows: [{ status: 'pending', item_title: 'Old item', item_description: 'Life jacket' }] });
  await request(app).post('/' + path + '/id/approve').set('x-member', 'accepted').send({}).expect(422);
  expect(query).toHaveBeenCalledTimes(1);
  expect(withTransaction).not.toHaveBeenCalled();
});
