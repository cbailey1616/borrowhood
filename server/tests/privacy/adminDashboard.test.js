import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const access = vi.hoisted(() => ({
  query: vi.fn(), overview: vi.fn(), adoption: vi.fn(), records: vi.fn(), health: vi.fn(),
}));
vi.mock('../../src/utils/db.js', () => ({ query: access.query }));
vi.mock('../../src/services/adminOverview.js', () => ({ getAdminOverview: access.overview }));
vi.mock('../../src/services/adminAdoption.js', () => ({ getAdminAdoption: access.adoption }));
vi.mock('../../src/services/adminRecords.js', () => ({ getAdminRecords: access.records }));
vi.mock('../../src/services/adminHealth.js', () => ({ getAdminHealth: access.health }));
import router from '../../src/routes/adminDashboard.js';

const app = express();
app.use('/api/admin/dashboard', router);
const get = path => request(app).get('/api/admin/dashboard/' + path).set('X-Borrowhood-Admin', '1');
const read = path => get(path).set('Cookie', '__Secure-borrowhood-admin=' + 'x'.repeat(43));
const endpoints = ['overview', 'adoption', 'health', 'records/members', 'records/reports'];
beforeEach(() => {
  vi.resetAllMocks();
  access.query.mockResolvedValue({ rows: [{id:'admin',is_admin:true}] });
});

describe('read-only dashboard routes', () => {
  it('guards every service before any data is requested, including cached aggregates', async () => {
    for (const path of endpoints) await get(path).expect(401);
    expect(access.query).not.toHaveBeenCalled();
    access.query.mockResolvedValue({ rows: [] });
    for (const path of endpoints) await read(path).expect(401);
    for (const fn of [access.overview,access.adoption,access.records,access.health]) expect(fn).not.toHaveBeenCalled();
  });
  it('rechecks the role, disables caching and uses the session viewer regardless of search fields', async () => {
    for (const path of endpoints) await read(path + '?days=7&viewerId=other').expect('Cache-Control', /no-store/).expect(200);
    expect(access.query).toHaveBeenCalledTimes(endpoints.length);
    expect(access.overview).toHaveBeenCalledWith(7);
    expect(access.adoption).toHaveBeenCalledWith(7);
    expect(access.records).toHaveBeenCalledWith('members',expect.any(Object),'admin');
    access.query.mockResolvedValue({ rows: [] });
    await read('overview').expect(401);
    expect(access.overview).toHaveBeenCalledTimes(1);
  });
  it('rejects arbitrary time ranges and returns a safe failure if a read fails', async () => {
    await read('overview?days=365').expect(400);
    await read('adoption?days=7&days=30').expect(400);
    access.health.mockRejectedValue(new Error('confidential database message'));
    const result = await read('health').expect(503);
    expect(result.text).not.toContain('confidential');
  });
});
