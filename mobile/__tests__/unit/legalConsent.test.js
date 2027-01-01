import api from '../../src/services/api';
import { attachConsentPresenter } from '../../src/services/legalConsent';

jest.unmock('../../src/services/api');
jest.mock('../../src/utils/config', () => ({ API_URL: 'https://example.test/api', REQUIRED_TERMS_VERSION: undefined }));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('../../src/utils/postUpdates', () => ({
  notifyListingChanged: value => value, notifyWantedChanged: value => value,
}), { virtual: true });

const originalFetch = global.fetch;
const reply = (status, value = {}) => ({ status, ok: status < 400, json: async () => value });
const challenge = (kind, signup = false, overrides = {}) => reply(428, {
  code: 'LEGAL_ACCEPTANCE_REQUIRED', kind, signup, version: kind + '-1',
  statement: 'This is the exact statement.', termsPath: '/legal/terms-2027-01-v1.html',
  privacyPath: '/privacy', ...overrides,
});
const sent = index => JSON.parse(global.fetch.mock.calls[index][1].body);
let show;
let detach;
beforeEach(() => {
  global.fetch = jest.fn();
  api.setAuthToken(null);
  show = jest.fn(prompt => prompt?.finish(true));
  detach = attachConsentPresenter(show);
});
afterEach(() => {
  detach();
  api.setAuthToken(null);
  global.fetch = originalFetch;
});

test.each([
  ['register', () => api.register({ email: 'sample@example.test', password: 'test-only' })],
  ['apple', () => api.loginWithApple('id', { givenName: 'Example' }, 'authorization')],
  ['google', () => api.loginWithGoogle('id')],
])('only adds acceptance to the challenged %s signup', async (_, action) => {
  global.fetch.mockResolvedValueOnce(challenge('terms', true)).mockResolvedValueOnce(reply(201));
  await action();
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(sent(0)).not.toHaveProperty('termsAcceptance');
  expect(sent(1)).toEqual({ ...sent(0), termsAcceptance: { accepted: true, version: 'terms-1' } });
  expect(show.mock.calls[0][0]).not.toHaveProperty('body');
});

test('existing sign-ins and disabled gates do not prompt', async () => {
  global.fetch.mockResolvedValue(reply(200));
  await api.loginWithApple('identity');
  await api.loginWithGoogle('identity');
  await api.register({ email: 'sample@example.test' });
  expect(show).not.toHaveBeenCalled();
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

test('accepts terms and risk separately before one successful exchange', async () => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValueOnce(challenge('terms')).mockResolvedValueOnce(reply(204))
    .mockResolvedValueOnce(challenge('risk')).mockResolvedValueOnce(reply(204))
    .mockResolvedValueOnce(reply(201, { id: 1 }));
  await expect(api.createTransaction({ listingId: 'test' })).resolves.toEqual({ id: 1 });
  expect(global.fetch).toHaveBeenCalledTimes(5);
  for (const [i, kind] of [[1, 'terms'], [3, 'risk']]) {
    const [url, config] = global.fetch.mock.calls[i];
    expect(url).toMatch(/\/api\/legal\/accept$/);
    expect(config.headers.Authorization).toBe('Bearer token');
    expect(sent(i)).toEqual({ kind, version: kind + '-1', accepted: true });
    expect(sent(i + 1)).toEqual(sent(0));
  }
});

test('repeated challenges stop before a second acceptance', async () => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValueOnce(challenge('risk')).mockResolvedValueOnce(reply(204))
    .mockResolvedValueOnce(challenge('risk'));
  await expect(api.approveTransaction('test')).rejects.toMatchObject({ status: 428 });
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

test.each([
  { termsPath: '//untrusted.invalid' }, { privacyPath: '/other' }, { statement: '' },
  { signup: true }, { version: null }, { kind: 'new' },
])('rejects malformed challenges without showing or replaying %j', async change => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValueOnce(challenge('risk', false, change));
  await expect(api.createTransaction({})).rejects.toMatchObject({ status: 428 });
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(show).not.toHaveBeenCalled();
});

test('no replay for an unrelated endpoint', async () => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValueOnce(challenge('risk'));
  await expect(api.confirmRentalReturn('test')).rejects.toMatchObject({ status: 428 });
  expect(show).not.toHaveBeenCalled();
});

test('never retries a failed acceptance write', async () => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValueOnce(challenge('risk')).mockRejectedValueOnce(new Error('offline'));
  await expect(api.createTransaction({})).rejects.toThrow('offline');
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test.each(['cancel', 'change account', 'unmount'])('%s prevents acceptance and replay', async action => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValueOnce(challenge('risk'));
  show.mockImplementationOnce(prompt => {
    if (action === 'change account') api.setAuthToken('different');
    else if (action === 'unmount') detach();
    else prompt.finish(false);
    prompt.finish(true);
  });
  await expect(api.createTransaction({})).rejects.toMatchObject({
    code: action === 'change account' ? 'SESSION_CHANGED' : 'LEGAL_CANCELLED',
  });
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('simultaneous actions cannot share a consent decision', async () => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValue(challenge('risk'));
  let ready;
  const shown = new Promise(resolve => { ready = resolve; });
  show.mockImplementationOnce(prompt => ready(prompt));
  const first = api.createTransaction({ listingId: 'first' });
  const prompt = await shown;
  await expect(api.createTransaction({ listingId: 'second' })).rejects.toMatchObject({ status: 428 });
  prompt.finish(false);
  await expect(first).rejects.toMatchObject({ code: 'LEGAL_CANCELLED' });
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('switching accounts during acceptance cannot replay the original action', async () => {
  api.setAuthToken('token');
  global.fetch.mockResolvedValueOnce(challenge('risk')).mockImplementationOnce(async () => {
    api.setAuthToken('different');
    return reply(204);
  });
  await expect(api.createTransaction({})).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
  expect(global.fetch).toHaveBeenCalledTimes(2);
});
