import { requestAudienceProblem, requestDatePreset, requestDeadlineLabel } from '../../src/utils/requestForm';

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
