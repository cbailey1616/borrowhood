export const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const hasRequestContent = draft => Boolean(
  draft.title?.trim() || draft.description?.trim() || draft.photoUri?.trim()
);

export function defaultRequestExpiry(now = new Date()) {
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString();
}

// Needed dates are local calendar days. Custom expirations are instants.
// Keep the same object for unchanged drafts, including any submission retry.
export function refreshRequestDates(draft, now = new Date()) {
  const today = localDate(now);
  const { neededFrom, neededUntil } = draft;
  let next = draft;
  if ((neededUntil && neededUntil < today) || (neededFrom && neededFrom < today && !neededUntil)) {
    next = { ...draft, neededFrom: '', neededUntil: '', datePreset: 'flexible' };
  } else if (neededFrom && neededFrom < today) {
    next = { ...draft, neededFrom: today, datePreset: 'custom' };
  }
  if (draft.expiresIn === 'custom' && !(new Date(draft.customExpiry) > now)) {
    next = { ...next, expiresIn: '1w', customExpiry: defaultRequestExpiry(now) };
  }
  return next;
}

export function requestDatePreset(preset, now = new Date()) {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const until = new Date(from);
  if (preset === 'weekend' && from.getDay() !== 0) {
    from.setDate(from.getDate() + (6 - from.getDay() + 7) % 7);
    until.setTime(from.getTime()); until.setDate(until.getDate() + 1);
  }
  return { neededFrom: localDate(from), neededUntil: localDate(until) };
}
export function requestAudienceProblem(visibility, friends) {
  if (!visibility?.length) return 'Choose who can see your post.';
  if (visibility.every(scope => scope === 'close_friends')) {
    if (friends.loading) return 'Checking who can see your post…';
    if (friends.error) return 'Could not check your friends. Try again before posting.';
    if (friends.count === 0) return 'You haven’t added any friends yet. Nobody else would see this post.';
  }
  return null;
}

// A request stops accepting offers at expiry or the end of its last needed
// calendar day in the poster's time zone, whichever happens first.
export function requestDeadlineLabel({ neededUntil, expiresIn, customExpiry }, now = new Date()) {
  const days = { '1d': 1, '3d': 3, '1w': 7 }[expiresIn];
  const expiry = expiresIn === 'custom' ? new Date(customExpiry)
    : days ? new Date(now.getTime() + days * 86400000) : null;
  const lastDay = neededUntil ? new Date(`${neededUntil}T23:59:59.999`) : null;
  const day = date => localDate(date) === localDate(now) ? 'today'
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  if (lastDay && (!expiry || lastDay <= expiry)) {
    return lastDay < now ? 'Choose a new end date.' : `Accepting offers through ${day(lastDay)}.`;
  }
  if (!expiry) return 'Accepting offers until you close this post.';
  if (expiry <= now) return 'Choose a new expiry date.';
  if (expiresIn === 'custom' || lastDay) {
    const time = expiry.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    return `Accepting offers until ${time} ${day(expiry)}.`;
  }
  return `Accepting offers for ${{ '1d': '1 day', '3d': '3 days', '1w': '1 week' }[expiresIn]}.`;
}
