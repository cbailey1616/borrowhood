import { expect, it } from 'vitest';
import { choices, confirmation } from '../../public/admin/review.js';
import { detailView } from '../../public/admin/reviewViews.js';
import { records } from '../../public/admin/records.js';

const id = '7dbf0157-ca5a-483b-bc83-76474090faa2';
const member = { id, status:'pending', verified:false, name:'<Kim & Pat>', actions:['note','suspend','sign_out'] };
const missing = { source:'return', issue:'non_return', reportedId:id, reportedName:'Jane', actions:['restore'], noteVisibility:'participants' };

it('keeps access separate from verification and offers only supported actions', () => {
  const html = records('members',{ items:[member], page:1, pageSize:25 });
  expect(html).toContain('Active');
  expect(html).toContain('Unverified');
  expect(html).toContain('data-review="members/' + id + '"');
  expect(html).not.toContain('<Kim');
  expect(choices(member,true).map(c => c.action)).toEqual(['note','sign_out','suspend']);
  expect(choices({ ...member,admin:true },true)).toEqual([]);
  expect(choices({ ...missing,selfCase:true },false)).toEqual([]);
  expect(choices({ ...missing,actions:['remove_content','suspend'] },false)).toEqual([]);
});

it('warns about active exchanges, explains note visibility and distinguishes account and borrowing decisions', () => {
  const target = { ...member,activeExchanges:2 };
  const form = confirmation(target,choices(target,true).find(c => c.action==='suspend'));
  expect(form).toContain('2 active exchanges');
  expect(form).toContain('Only admins');
  expect(form).toContain('&lt;Kim &amp; Pat&gt;');
  expect(form).toContain('minlength="10"');
  const borrowing = confirmation(missing,choices(missing,false)[0]);
  expect(borrowing).toContain('Restore borrowing');
  expect(borrowing).toContain('both be notified');
  expect(borrowing).not.toContain('Only admins');
  const safety = {source:'safety',actions:['restore']};
  const account = confirmation(safety,choices(safety,false)[0]);
  expect(account).toContain('Restore access');
  expect(account).toContain('minlength="3"');
  expect(account).toContain('Only admins');
});

it('escapes evidence and displays only same-origin signed photo paths', () => {
  const html = detailView({ ...missing, detail:'<script>unexpected()</script>', response:'<a href="#">', appealStatus:'pending',
    photos:['https://example.invalid/api/private-photos/a.b.c?photo=xyz','https://tracker.invalid/a','/api/private-photos/../admin'],
    history:[{action:'dismiss',note:'<img onerror=alert(1)>'}],
  },false);
  expect(html).not.toMatch(/<script|<a href|<img onerror|\.invalid|\.\.\/admin/);
  expect(html).toContain('src="/api/private-photos/a.b.c?photo=xyz"');
  expect(html).toContain('data-review="members/' + id + '"');
  expect(html).toContain('Both the owner and borrower');
});

it('identifies a borrower’s own damage report and links a suspension to its original decision', () => {
  const html = detailView({ source:'safety',issue:'damage',reportedId:id,reporterId:id,reporterRole:'borrower' },false);
  expect(html).toContain('reported this damage themselves');
  expect(html.match(/data-review=/g)).toHaveLength(1);
  const account = detailView({ ...member,status:'suspended',suspensionReportId:id,reports:[{source:'safety',id}] },true);
  expect(account).toContain('data-review="disputes/safety/' + id + '"');
  expect(account.match(/data-review=/g)).toHaveLength(1);
});

it('retains the escaped subject and reference on the confirmation and prints a precise deadline', () => {
  const report = { ...missing, id, title:'Tools <for two>', reportedName:'Jamie & Co', queueStatus:'waiting',
    status:'open', responseDueAt:'2026-10-04T12:15:00Z' };
  const form = confirmation(report, choices(report, false)[0]);
  expect(form).toContain('Tools &lt;for two&gt;');
  expect(form).toContain('Jamie &amp; Co');
  expect(form).toContain('Case 7dbf0157');
  expect(records('reports', { items:[report], page:1, pageSize:25 })).toMatch(/12:15.*UTC/);
});
