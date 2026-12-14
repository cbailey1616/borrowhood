import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { electScheduler } from '../../src/services/schedulerLeader.js';
vi.mock('../../src/utils/logger.js', () => ({ default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const session = leader => Object.assign(new EventEmitter(), {
  connect: vi.fn(async () => {}),
  query: vi.fn(async () => ({ rows: [{ leader }] })),
  end: vi.fn(async () => {}),
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('releases the standby session and can take over after the holder leaves', async () => {
  const standby = session(false), holder = session(true);
  const open = vi.fn().mockReturnValueOnce(standby).mockReturnValue(holder);
  const drain = vi.fn(async () => {});
  const start = vi.fn(() => drain);
  const stop = electScheduler(open, start);
  await vi.advanceTimersByTimeAsync(1);
  expect(standby.query).toHaveBeenCalledWith(expect.stringContaining('pg_try_advisory_lock'));
  expect(standby.end).toHaveBeenCalledOnce();
  expect(start).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(25000);
  expect(start).toHaveBeenCalledOnce();
  expect(holder.query).toHaveBeenCalledWith('SELECT 1');
  expect(holder.end).not.toHaveBeenCalled();
  await stop();
  expect(drain).toHaveBeenCalledOnce();
  expect(drain.mock.invocationCallOrder[0]).toBeLessThan(holder.end.mock.invocationCallOrder[0]);
  expect(vi.getTimerCount()).toBe(0);
});

it('drains after an unexpected disconnect and retries even if the next connection fails', async () => {
  const first = session(true), failed = session(false), last = session(true);
  failed.connect.mockRejectedValueOnce(new Error('offline'));
  const open = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(failed).mockReturnValue(last);
  const drain = vi.fn(async () => {});
  const start = vi.fn(() => drain);
  const stop = electScheduler(open, start);
  await vi.advanceTimersByTimeAsync(1);
  first.emit('error', new Error('lost database'));
  await vi.advanceTimersByTimeAsync(1);
  expect(drain).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(30000);
  expect(start).toHaveBeenCalledTimes(2);
  await stop();
  expect(drain).toHaveBeenCalledTimes(2);
});

it('cannot start a scheduler when shutdown occurs during a claim', async () => {
  const client = session(true), start = vi.fn();
  const stop = electScheduler(() => client, start);
  await stop();
  expect(start).not.toHaveBeenCalled();
  expect(client.end).toHaveBeenCalledOnce();
});
