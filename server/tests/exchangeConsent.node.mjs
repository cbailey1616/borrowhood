import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  blockedExchangeItem, containsProhibitedText, postWarning, prohibitedPost,
  republishesProhibitedPost, screenPost,
} from '../src/services/contentPolicy.js';

const version = '2027-01-v1';
function setPolicy(t, enabled) {
  const old = process.env.BORROWHOOD_LEGAL_VERSION;
  if (enabled) process.env.BORROWHOOD_LEGAL_VERSION = version;
  else delete process.env.BORROWHOOD_LEGAL_VERSION;
  t.after(() => {
    if (old === undefined) delete process.env.BORROWHOOD_LEGAL_VERSION;
    else process.env.BORROWHOOD_LEGAL_VERSION = old;
  });
}

test('disabled rollout preserves the original posting rules', t => {
  setPolicy(t, false);
  assert.equal(prohibitedPost('Recalled item'), true);
  assert.equal(prohibitedPost('Car seat'), false);
  assert.equal(blockedExchangeItem('CPAP machine'), false);
});

test('active rules check both fields and existing inventory, without screening safety reports as listings', t => {
  setPolicy(t, true);
  for (const item of [
    'Recalled drill', 'Saw with missing safety guard', 'Ladder under recall', 'Child restraint system', 'Infant car-seat',
    'Booster Seats', 'Oxygen concentrator', 'CPAP machine', 'Medical equipment',
    'Infusion pump', 'Fall-arrest harness', 'Climbing rope', 'Lifejacket',
    'Scuba regulator', 'Protective helmet', 'Helmet', 'ＣＡＲ＿ＳＥＡＴ', 'life\u200b jacket',
  ]) {
    assert.ok(prohibitedPost(item), item);
    assert.ok(blockedExchangeItem('Old listing', item), item);
    assert.ok(republishesProhibitedPost({ title: item }, { description: 'Updated' }), item);
    assert.equal(containsProhibitedText('Please report this ' + item), false, item);
    const response = {
      status(code) { assert.equal(code, 422); return this; },
      json(body) { return body; },
    };
    assert.equal(screenPost({ body: { description: item } }, response, () => assert.fail(item)), postWarning);
  }
});

test('ordinary items, accessories and corrections remain possible', t => {
  setPolicy(t, true);
  for (const title of ['Rope for crafts', 'Glue gun', 'Car seat organizer', 'Bike helmet cover', 'Rope ladder', 'Medical books', 'Clamp, never recalled']) {
    assert.equal(prohibitedPost(title), false, title);
  }
  assert.equal(republishesProhibitedPost({ title: 'Booster seat' }, { title: 'Dining chairs' }), false);
});

// Guard placement is significant. Clients replay only a 428 that preceded
// all mutations. Check aliases as well as the main mobile paths.
const route = name => readFileSync(new URL('../src/routes/' + name + '.js', import.meta.url), 'utf8');
test('request, approval, private offer, pickup and community inventory all require the exchange guard', () => {
  for (const [name, urls] of Object.entries({
    transactions: ['/', '/:id/approve', '/:id/pickup'],
    rentals: ['/:id/approve', '/:id/pickup'],
    library: ['/donate', '/:itemId/checkout'],
    requests: ['/:id/offers'],
  })) {
    const source = route(name);
    for (const url of urls) {
      const guard = url.endsWith('/pickup') ? 'requirePickupConsent' : 'requireExchangeConsent';
      assert.ok(source.includes("router.post('" + url + "', authenticate, " + guard + ","), name + url);
    }
  }
  assert.match(route('listings'), /requestMatchId \? requireExchangeConsent : requireTermsConsent/);
  assert.match(route('listings'), /router\.post\('\/', authenticate, requirePublicationConsent,/);
  for (const name of ['requests', 'bundles']) assert.ok(route(name).includes("router.post('/', authenticate, requireTermsConsent,"));
});

test('cancellation, decline, return, and dispute paths remain open', () => {
  for (const name of ['transactions', 'rentals', 'library']) {
    for (const line of route(name).split('\n')) {
      if (/router\.post\('.*\/(?:cancel|decline|return|damage-claim)'/.test(line)) {
        assert.doesNotMatch(line, /require(?:Exchange|Terms)Consent/);
      }
    }
  }
});
