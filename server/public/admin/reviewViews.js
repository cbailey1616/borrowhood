import { date, esc, icon, label, num, tag } from './ui.js';
import { issueName } from './records.js';

const time = new Intl.DateTimeFormat('en-US', { dateStyle:'medium', timeStyle:'short', timeZone:'UTC' });
const stamp = value => value && Number.isFinite(Date.parse(value)) ? esc(time.format(new Date(value))) + ' UTC' : '';
const section = (title, body) => body ? `<section class="reviewSection"><h3>${title}</h3>${body}</section>` : '';
const text = value => value ? `<p class="reviewText" dir="auto">${esc(value)}</p>` : '';
const notice = message => `<p class="reviewNotice">${message}</p>`;
const note = message => `<p class="note">${message}</p>`;
function facts(rows) {
  const fields = rows.filter(([,value]) => value).map(([name, value]) =>
    `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
  return fields ? `<dl class="reviewFacts">${fields}</dl>` : '';
}

function record(path, name, hint, badge = '') {
  const content = `<span><strong dir="auto">${esc(name)}</strong><small>${esc(hint)}</small></span>${badge}`;
  if (!/^(?:members|disputes\/(?:safety|return))\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(path)) {
    return `<div class="reviewLink">${content}</div>`;
  }
  return `<button type="button" class="reviewLink" data-review="${esc(path)}">${content}${icon('right')}</button>`;
}

// The API may use a different public hostname. Send only signed photo paths
// to this dashboard's own origin, never an uploader's original URL.
function privatePath(value) {
  if (typeof value !== 'string' || !/^(?:https?:\/\/[^/]+)?\/api\/private-photos\//i.test(value)) return '';
  try {
    const { pathname, search } = new URL(value, 'https://dashboard.invalid');
    return /^\/api\/private-photos\/[\w-]+(?:\.[\w-]+)*$/.test(pathname) && /^(?:\?photo=[\w-]+)?$/.test(search)
      ? pathname + search : '';
  } catch { return ''; }
}

function photos(values = []) {
  if (!Array.isArray(values)) return '';
  const paths = values.map(privatePath).filter(Boolean);
  if (!paths.length) return '';
  return `<div class="reviewPhotos">${paths.map((path,i) =>
    `<button type="button" data-photo="${esc(path)}" aria-expanded="false">
      <img src="${esc(path)}" alt="Report photo ${i+1} of ${paths.length}" referrerpolicy="no-referrer">
    </button>`).join('')}</div>`;
}

const actions = new Map(Object.entries({
  note:'Note added', sign_out:'Signed out on all devices', suspend:'Account suspended',
  dismiss:'Report dismissed', reopen:'Report reopened', remove_content:'Content removed',
  confirm:'Non-return confirmed', overturn:'Appeal accepted', uphold:'Appeal denied',
  ban:'Borrowing permanently restricted',
}));
function history(data, isMember) {
  const entries = data.history || [];
  const restore = data.source === 'return' ? 'Borrowing restored' : 'Account restored';
  const visibility = data.noteVisibility === 'participants'
    ? 'Both the owner and borrower can read decision notes.' : 'Only admins can read these notes.';
  const list = entries.map(entry => {
    const action = entry.action === 'restore' ? restore : actions.get(entry.action) || entry.action;
    const byline = [esc(entry.adminName), stamp(entry.createdAt)].filter(Boolean).join(' · ');
    return `<li><strong>${esc(action)}</strong><small>${byline}</small>${text(entry.note)}</li>`;
  }).join('');
  return section(isMember ? 'Account history' : 'Review history',
    note((list ? '' : 'No previous actions. ') + visibility) + (list ? `<ol class="reviewHistory">${list}</ol>` : ''));
}

function exchangeWarning(data) {
  return data.activeExchanges > 0 && data.actions?.includes('suspend')
    ? notice(`Suspending this member could interrupt ${num(data.activeExchanges)} active exchange${data.activeExchanges === 1 ? '' : 's'}.`) : '';
}

function memberDetails(data) {
  const account = facts([
    ['Joined', date(data.createdAt)],
    ['Identity', data.verified ? tag('Verified','good') : tag('Unverified')],
    ['Active exchanges', num(data.activeExchanges)],
    ['Reports', num(data.reportCount)],
  ]);
  const reports = data.reports || [];
  const origin = data.suspensionReportId;
  const related = reports.filter(r => !(origin && r.source === 'safety' && r.id === origin))
    .map(r => record(`disputes/${r.source}/${r.id}`, issueName(r.issue), date(r.createdAt), tag(r.status))).join('');
  return section('Account', account +
    (data.admin ? notice('Administrator accounts are protected.') : exchangeWarning(data)) +
    (origin ? record('disputes/safety/' + origin, 'Suspension report', 'Review this case to restore access') : '')) +
    section('Recent reports', related) + history(data, true);
}

function people(data, disclosure) {
  const person = (id, name, role, badge) => record('members/' + id, name || 'Deleted account', role, badge);
  const reporter = data.reporterRole === 'owner' ? 'Owner · Filed the report' : 'Filed the report';
  const subject = disclosure ? 'Borrower · Filed the report' : data.issue === 'other' ? 'Reported member' : 'Borrower';
  const count = data.reportCount > 1 ? ` · ${num(data.reportCount)} safety reports` : '';
  return section('People',
    (disclosure ? '' : person(data.reporterId, data.reporterName, reporter)) +
    person(data.reportedId, data.reportedName, subject + count, data.accountStatus === 'suspended' ? tag('Suspended','warn') : '') +
    (data.reportedIsAdmin ? notice('This member is an administrator. Account actions are restricted.') : exchangeWarning(data)));
}

function returnDetails(data) {
  const response = facts([
    ['Response due', stamp(data.responseDueAt)],
    ['Received', stamp(data.responseAt)],
  ]) + (text(data.response) || note(data.queueStatus === 'waiting' ? 'The borrower still has time to respond.' : 'No response recorded.'));
  const outcome = data.appealStatus === 'upheld' ? 'Accepted' : data.appealStatus;
  const appeal = outcome ? tag(outcome, outcome === 'pending' ? 'warn' : '') + text(data.appeal) : '';
  const restriction = data.restriction;
  const access = restriction?.state === 'hold' ? 'On hold' : restriction?.state === 'review' ? 'Paused for review'
    : restriction?.state === 'permanent' ? 'Permanently restricted' : 'Unrestricted';
  return section('Borrower appeal', appeal) + section('Borrower response', response) +
    section('Borrowing access', facts([
      ['Return restriction', restriction ? access : 'None'],
      ['Earliest review', restriction?.state === 'hold' && stamp(restriction.untilAt)],
      ['Owners with confirmed reports', num(data.confirmedOwners)],
    ]) + note('Counts distinct owners over the past 12 months.'));
}

function caseDetails(data) {
  const disclosure = data.issue === 'damage' && (data.reporterRole === 'borrower' ||
    (data.reporterId && data.reporterId === data.reportedId));
  const report = facts([
    ['Reported', stamp(data.createdAt)],
    ['Reason', esc(data.reason)],
    ['Content', data.issue === 'other' && data.contentType && label(data.contentType)],
    ['Last reviewed', stamp(data.reviewedAt)],
  ]) + text(data.detail) + photos(data.photos);
  const exchange = facts([
    ['Exchange status', data.exchangeStatus && label(data.exchangeStatus)],
    ['Picked up', stamp(data.pickupAt)],
    ['Return due', data.dueDate && date(data.dueDate)],
    ['Returned', stamp(data.returnedAt)],
    ['Resolved', stamp(data.resolvedAt)],
  ]);
  return (data.selfCase ? notice('You’re involved in this case. Another admin must review it.') : '') +
    (disclosure ? notice('The borrower reported this damage themselves. Account actions apply to the borrower.') : '') +
    section('Report', report) + people(data, disclosure) + section('Exchange', exchange) +
    (data.source === 'return' ? returnDetails(data) : '') + history(data, false);
}

export function detailView(data, isMember) {
  return isMember ? memberDetails(data) : caseDetails(data);
}
