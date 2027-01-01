// The API can challenge a request only BEFORE it makes any changes. Never
// replay a timeout, an ambiguous response or a request for another session.
const signup = /^\/auth\/(register|google|apple)$/;
const exchange = /^\/(transactions|(transactions|rentals)\/[\w-]+\/(approve|pickup)|requests\/[\w-]+\/offers|library\/(donate|[\w-]+\/checkout))$/;
const publish = /^\/(listings|requests|requests\/[\w-]+\/renew|bundles)$/;
const edit = /^\/(listings|requests)\/[\w-]+$/;
const error = (message, code = 'LEGAL_ACCEPTANCE_REQUIRED') =>
  Object.assign(new Error(message), { code, status: 428 });

const social = /^\/auth\/(google|apple)$/;
export const launchUnavailable = () =>
  error('Borrowhood could not confirm the current terms. Check for an app update or try again later.', 'LEGAL_UPDATE_REQUIRED');

function needsPreflight(endpoint, options) {
  if (options.method === 'POST') {
    return signup.test(endpoint) || endpoint === '/auth/register/verify' ||
      exchange.test(endpoint) || publish.test(endpoint);
  }
  if (options.method !== 'PATCH' || !edit.test(endpoint)) return false;
  const { status } = JSON.parse(options.body);
  return endpoint.startsWith('/listings/') ? status !== 'paused' : !['closed', 'fulfilled'].includes(status);
}

// Launch clients must never send a new signup or exchange to an older API
// that silently ignores consent. The dedicated sign-in route cannot register.
export async function launchRequest(endpoint, options, requiredTermsVersion, readStatus, assertSession) {
  if (!requiredTermsVersion || !needsPreflight(endpoint, options)) return { endpoint, options };
  let status;
  try { status = await readStatus(); }
  catch { status = null; }
  assertSession();
  const ready = status?.enabled === true && status.termsVersion === requiredTermsVersion &&
    status.riskVersion === `exchange-${requiredTermsVersion}`;
  if (!ready && !social.test(endpoint)) throw launchUnavailable();
  if (endpoint.startsWith('/auth/')) {
    return {
      endpoint: ready ? endpoint : endpoint + '/existing',
      options: { ...options, body: JSON.stringify({ ...JSON.parse(options.body), requiredTermsVersion }) },
    };
  }
  return { endpoint, options: { ...options, headers: { ...options.headers, 'X-Borrowhood-Terms-Version': requiredTermsVersion } } };
}

let presenter = null;
let pending = null;
let nextId = 0;

export function cancelLegalConsent() {
  pending?.finish(false);
}

export function attachConsentPresenter(show) {
  presenter = show;
  return () => {
    if (presenter !== show) return;
    presenter = null;
    cancelLegalConsent();
  };
}

function ask(challenge) {
  if (!presenter || pending) throw error('Please finish the current action and try again.');
  return new Promise(resolve => {
    const prompt = {
      ...challenge, id: ++nextId,
      finish(answer) {
        if (pending !== prompt) return;
        pending = null;
        presenter?.(null);
        resolve(answer === true);
      },
    };
    pending = prompt;
    presenter(prompt);
  });
}

export async function continueAfterConsent({ data, endpoint, options, authenticated, assertSession, request, seen, requiredTermsVersion }) {
  const { kind, version, statement, termsPath, privacyPath } = data;
  if (requiredTermsVersion && (termsPath !== `/legal/terms-${requiredTermsVersion}.html` ||
      version !== (kind === 'risk' ? `exchange-${requiredTermsVersion}` : requiredTermsVersion))) {
    throw launchUnavailable();
  }
  const isSignup = options.method === 'POST' && signup.test(endpoint);
  const isExchange = options.method === 'POST' && (exchange.test(endpoint) ||
    (endpoint === '/listings' && Boolean(JSON.parse(options.body).requestMatchId)));
  const isPost = (options.method === 'POST' && publish.test(endpoint)) ||
    (options.method === 'PATCH' && edit.test(endpoint));
  const allowed = isSignup ? kind === 'terms' : authenticated && (isExchange || (isPost && kind === 'terms'));
  if (!allowed || data.signup !== isSignup || !['terms', 'risk'].includes(kind) || seen.includes(kind) ||
      typeof version !== 'string' || !/^[A-Za-z0-9._-]{1,100}$/.test(version) ||
      typeof statement !== 'string' || !statement.trim() ||
      typeof termsPath !== 'string' || !/^\/legal\/terms-[A-Za-z0-9_-]+\.html$/.test(termsPath) ||
      privacyPath !== '/privacy') {
    throw error('Could not confirm the current terms. Please update Borrowhood or try again.');
  }

  // Never pass the request body, credentials or user details to the UI.
  const confirmed = await ask({ kind, version, statement, termsPath, privacyPath, signup: isSignup });
  assertSession();
  if (!confirmed) throw error('You chose not to continue. Your request was canceled.', 'LEGAL_CANCELLED');
  const tried = [...seen, kind];
  if (isSignup) {
    const body = JSON.stringify({ ...JSON.parse(options.body), termsAcceptance: { version, accepted: true } });
    return request(endpoint, { ...options, body }, tried);
  }
  await request('/legal/accept', {
    method: 'POST', body: JSON.stringify({ kind, version, accepted: true }),
  }, tried);
  assertSession();
  return request(endpoint, options, tried);
}
