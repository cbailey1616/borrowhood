import { refreshRequestDates, hasRequestContent, requestAudienceProblem, requestDatePreset, requestDeadlineLabel } from '../../src/utils/requestForm';

it('blocks friends-only requests with no accepted friends', () => {
  expect(requestAudienceProblem(['close_friends'], { count: 0 }, false)).toMatch(/Nobody else/);
});
it('does not mistake a loading or failed friends check for an empty audience', () => {
  expect(requestAudienceProblem(['close_friends'], { loading: true }, false)).toMatch(/Checking/);
  expect(requestAudienceProblem(['close_friends'], { error: true }, false)).toMatch(/Could not check/);
});
it('allows town requests even without friends or verification', () => {
  expect(requestAudienceProblem(['town'], { count: 0 })).toBeNull();
  expect(requestAudienceProblem(['town', 'close_friends'], { error: true })).toBeNull();
  expect(requestAudienceProblem(['close_friends'], { count: 1 }, false)).toBeNull();
});
it('uses local dates for today and the current/upcoming weekend', () => {
  expect(requestDatePreset('today', new Date(2026, 8, 4))).toEqual({ neededFrom: '2026-09-04', neededUntil: '2026-09-04' });
  expect(requestDatePreset('weekend', new Date(2026, 8, 4))).toEqual({ neededFrom: '2026-09-05', neededUntil: '2026-09-06' });
  expect(requestDatePreset('weekend', new Date(2026, 8, 6))).toEqual({ neededFrom: '2026-09-06', neededUntil: '2026-09-06' });
});

it('lets the last local day cap long and indefinite posts, but respects an earlier custom cutoff', () => {
  const now = new Date(2026, 8, 4, 8);
  const dates = { neededUntil: '2026-09-04' };
  for (const expiresIn of ['1w', 'never']) {
    expect(requestDeadlineLabel({ ...dates, expiresIn }, now)).toBe('Accepting offers through today.');
  }
  const customExpiry = new Date(2026, 8, 4, 11, 15).toISOString();
  expect(requestDeadlineLabel({ ...dates, expiresIn: 'custom', customExpiry }, now)).toMatch(/until .*11:15.*today/);
  expect(requestDeadlineLabel({ neededUntil: '2026-09-06', expiresIn: '1d' }, now)).toMatch(/until .*Sep 5/);
});

describe('Wanted draft dates', () => {
  const now = new Date(2026, 11, 25, 18, 0);
  it('resets elapsed dates and custom expiry, preserving the post and audience', () => {
    const old = {
      title: 'Ladder', photoUri: 'file:///ladder.jpg', visibility: ['close_friends'],
      neededFrom: '2026-10-25', neededUntil: '2026-10-26', datePreset: 'weekend',
      expiresIn: 'custom', customExpiry: new Date(2026, 9, 26).toISOString(),
    };
    const fresh = refreshRequestDates(old, now);
    expect(fresh).toEqual({ ...old, neededFrom: '', neededUntil: '', datePreset: 'flexible',
      expiresIn: '1w', customExpiry: new Date(2026, 11, 26, 18).toISOString() });
    expect(old.neededFrom).toBe('2026-10-25');
  });

  it('keeps the remaining part of an ongoing range through the local end of today', () => {
    const draft = { neededFrom: '2026-12-22', neededUntil: '2026-12-25' };
    expect(refreshRequestDates(draft, now)).toEqual({ ...draft, neededFrom: '2026-12-25', datePreset: 'custom' });
    expect(refreshRequestDates({ neededFrom: '2026-12-22' }, now)).toMatchObject({ neededFrom: '', neededUntil: '' });
  });

  it('does not change valid future dates or the submission retry data', () => {
    const draft = { neededFrom: '2026-12-26', neededUntil: '2026-12-27', datePreset: 'weekend',
      expiresIn: 'custom', customExpiry: new Date(2026, 11, 25, 19).toISOString(), __submission: { fingerprint: 'as-is' } };
    expect(refreshRequestDates(draft, now)).toBe(draft);
    expect(refreshRequestDates({ ...draft, customExpiry: 'bad' }, now)).toMatchObject({
      expiresIn: '1w', neededFrom: '2026-12-26', neededUntil: '2026-12-27',
    });
  });

  it('only treats a title, details or a photo as content', () => {
    expect(hasRequestContent({ description: ' \n ', categoryId: 'tools', neededFrom: '2026-12-26', visibility: ['town'] })).toBe(false);
    for (const field of ['title', 'description', 'photoUri']) expect(hasRequestContent({ [field]: 'something' })).toBe(true);
  });
});
