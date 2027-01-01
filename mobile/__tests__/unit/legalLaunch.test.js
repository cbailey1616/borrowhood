import api from '../../src/services/api';
import { attachConsentPresenter } from '../../src/services/legalConsent';
import eas from '../../eas.json';

jest.unmock('../../src/services/api');
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('../../src/utils/config', () => ({ API_URL: 'https://example.test/api', REQUIRED_TERMS_VERSION: '2027-01-v1' }));
jest.mock('../../src/utils/postUpdates', () => ({
  notifyListingChanged: value => value, notifyWantedChanged: value => value,
}));

const originalFetch = global.fetch;
const version = '2027-01-v1';
const ready = { enabled: true, termsVersion: version, riskVersion: 'exchange-' + version };
const reply = (status, data = {}) => ({ ok: status < 400, status, json: async () => data });
const challenge = (signup = false, changes = {}) => reply(428, {
  code: 'LEGAL_ACCEPTANCE_REQUIRED', kind: 'terms', version, signup,
  statement: 'Terms', termsPath: '/legal/terms-2027-01-v1.html', privacyPath: '/privacy', ...changes,
});
const calls = () => global.fetch.mock.calls;
const routes = () => calls().map(([url]) => url.replace('https://example.test/api', ''));
let detach;
let present;
beforeEach(() => {
  global.fetch = jest.fn();
  api.setAuthToken(null);
  present = jest.fn(prompt => prompt?.finish(true));
  detach = attachConsentPresenter(present);
});
afterEach(() => {
  detach();
  api.setAuthToken(null);
  global.fetch = originalFetch;
});

test('only production and launch-qa pin the approved terms', () => {
  const pinned = Object.entries(eas.build)
    .filter(([, profile]) => profile.env?.EXPO_PUBLIC_REQUIRED_TERMS_VERSION)
    .map(([name, profile]) => [name, profile.env.EXPO_PUBLIC_REQUIRED_TERMS_VERSION]);
  expect(Object.fromEntries(pinned)).toEqual({ production: version, 'launch-qa': version });
});

test.each([
  () => api.register({}), () => api.verifySignupCode('challenge', '123456'),
  () => api.createListing({}), () => api.createRequest({}), () => api.offerItem('request', 'listing'),
  () => api.updateListing('listing', { status: 'available' }), () => api.createTransaction({}),
  () => api.approveRental('id'), () => api.approveTransaction('id'),
])('an old server cannot receive a launch signup, post or exchange %#', async action => {
  global.fetch.mockResolvedValueOnce(reply(404));
  await expect(action()).rejects.toMatchObject({ code: 'LEGAL_UPDATE_REQUIRED' });
  expect(routes()).toEqual(['/legal/status']);
});

test.each([
  { ...ready, enabled: false }, { ...ready, enabled: 'true' },
  { ...ready, termsVersion: 'old' }, { ...ready, riskVersion: 'old' }, null,
])('fails closed for disabled or stale gates %#', async status => {
  global.fetch.mockResolvedValueOnce(reply(200, status));
  await expect(api.createTransaction({})).rejects.toMatchObject({ code: 'LEGAL_UPDATE_REQUIRED' });
  expect(routes()).toEqual(['/legal/status']);
});

test('an unavailable gate never sends a signup request', async () => {
  global.fetch.mockRejectedValueOnce(new Error('offline'));
  await expect(api.register({})).rejects.toMatchObject({ code: 'LEGAL_UPDATE_REQUIRED' });
  expect(routes()).toEqual(['/legal/status']);
});

test.each(['google', 'apple'])('uses only the existing-account %s route when gates are down', async provider => {
  global.fetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(reply(200, { user: 'existing' }));
  const result = await (provider === 'google' ? api.loginWithGoogle('id') : api.loginWithApple('id'));
  expect(result.user).toBe('existing');
  expect(routes()).toEqual(['/legal/status', '/auth/' + provider + '/existing']);
  expect(JSON.parse(calls()[1][1].body).requiredTermsVersion).toBe(version);
});

test('a legacy API cannot receive a fallback social signup', async () => {
  global.fetch.mockResolvedValue(reply(404));
  await expect(api.loginWithGoogle('id')).rejects.toMatchObject({ code: 'LEGAL_UPDATE_REQUIRED' });
  expect(routes()).toEqual(['/legal/status', '/auth/google/existing']);
});

test('preflights once per action without credentials or caching and preserves the header through replay', async () => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValueOnce(reply(200, ready)).mockResolvedValueOnce(challenge())
    .mockResolvedValueOnce(reply(204)).mockResolvedValueOnce(reply(201));
  await api.createTransaction({});
  expect(routes()).toEqual(['/legal/status', '/transactions', '/legal/accept', '/transactions']);
  expect(calls()[0][1]).toMatchObject({ credentials: 'omit', cache: 'no-store', method: 'GET' });
  expect(calls()[0][1].headers.Authorization).toBeUndefined();
  for (const i of [1, 3]) expect(calls()[i][1].headers['X-Borrowhood-Terms-Version']).toBe(version);
});

test('pins the version at signup, on replay and at verification', async () => {
  global.fetch.mockResolvedValueOnce(reply(200, ready)).mockResolvedValueOnce(challenge(true))
    .mockResolvedValueOnce(reply(202)).mockResolvedValueOnce(reply(200, ready)).mockResolvedValueOnce(reply(201));
  await api.register({});
  await api.verifySignupCode('challenge', '123456');
  expect(routes()).toEqual(['/legal/status', '/auth/register', '/auth/register', '/legal/status', '/auth/register/verify']);
  for (const i of [1, 2, 4]) expect(JSON.parse(calls()[i][1].body).requiredTermsVersion).toBe(version);
});

test('rejects changed versions after preflight', async () => {
  global.fetch.mockResolvedValueOnce(reply(200, ready)).mockResolvedValueOnce(challenge(true, { version: 'different' }));
  await expect(api.loginWithApple('id')).rejects.toMatchObject({ code: 'LEGAL_UPDATE_REQUIRED' });
  expect(present).not.toHaveBeenCalled();
  expect(routes()).toEqual(['/legal/status', '/auth/apple']);
});

test('aborts on a session change during preflight', async () => {
  global.fetch.mockImplementationOnce(async () => {
    api.setAuthToken('another');
    return reply(200, ready);
  });
  await expect(api.createListing({})).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
  expect(routes()).toEqual(['/legal/status']);
});

test('closure, recovery, returns, deletion, cancellation and login stay accessible', async () => {
  global.fetch.mockResolvedValue(reply(200));
  await api.login('email', 'password');
  await api.forgotPassword('email');
  await api.cancelTransaction('id');
  await api.updateListing('id', { status: 'paused' });
  await api.updateRequest('id', { status: 'closed' });
  await api.updateRequest('id', { status: 'fulfilled' });
  await api.confirmRentalReturn('id');
  await api.deleteAccount();
  expect(routes()).not.toContain('/legal/status');
  expect(calls()).toHaveLength(8);
});
