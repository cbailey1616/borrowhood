import { pages, filters, icon, num, date, stamp, esc, tag, label } from './ui.js';

const columns = {
  members:['Member','Account status','Identity','Role','Joined'],
  neighborhoods:['Neighborhood','Members','Status','Created'],
  listings:['Item','Type','Status','Available','Posted'],
  requests:['Wanted post','Type','Status','Posted'],
  exchanges:['Item','Status','Return due','Requested'],
  ideas:['Project','Items','Owned','Linked to exchanges','Started'],
  reports:['Issue','Queue','Status','Response due','Reported'],
};
const titles = {
  reports:'issue or ID',members:'name or ID',neighborhoods:'name or ID',ideas:'project or ID',
};
export function controls(section,filter) {
  return `<form id="search" role="search"><label>${icon('search')}<input type="search" autocomplete="off" aria-label="Search records" placeholder="Search by ${titles[section]||'visible title or ID'}" maxlength="100"></label><button>Search</button></form>
    <select aria-label="Filter records" id="filter"><option value="all">All ${esc(pages[section][0].toLowerCase())}</option>
    ${filters[section].map(f=>`<option value="${f}" ${filter===f?'selected':''}>${section==='reports'?queueName(f):label(f)}</option>`).join('')}</select>`;
}
const queueName = value => ({ pending:'Pending review', open:'Open reports', ready:'Ready to review',
  waiting:'Awaiting response', appeal:'Appeals', reviewed:'Reviewed' })[value] || label(value);
export const issueName = issue => ({ non_return:'Item not returned', damage:'Item damage', other:'Safety report' })[issue] || 'Report';
// Pending identity verification does not prevent ordinary access.
export const accountStatus = status => ['pending','verified'].includes(status) ? 'Active' : status;
const badge = value=>tag(value,['completed','returned','active','open','fulfilled','verified','reviewed'].includes(value)?'good':['suspended','appeal','ready','overdue'].includes(value)?'warn':'');
function fields(key,r) {
  const title=r.title?esc(r.title):`<span class="restricted">${icon('lock')}Restricted title</span>`;
  switch (key) {
    case 'members':return [esc(r.name),tag(accountStatus(r.status),r.status==='suspended'?'warn':''),r.verified?tag('Verified','good'):tag('Unverified'),r.admin?'Admin':'Member'];
    case 'neighborhoods':return [esc(r.name),num(r.members),badge(r.active?'active':'inactive')];
    case 'listings':return [title,label(r.type),badge(r.status),r.available?'Yes':'No'];
    case 'requests':return [title,label(r.type),badge(r.status)];
    case 'exchanges':return [title,badge(r.status),date(r.dueDate)+(r.overdue?' '+tag('Overdue','warn'):'')];
    case 'ideas':return [esc(r.template),num(r.items),num(r.owned),num(r.linked)];
    case 'reports':return [issueName(r.issue),tag(queueName(r.queueStatus),['appeal','ready'].includes(r.queueStatus)?'warn':''),label(r.status),
      r.queueStatus==='waiting'?stamp(r.responseDueAt):'—'];
  }
}
export function records(key,{items,page,hasMore,pageSize},narrowed) {
  const pos=(page-1)*pageSize;
  const action=key==='members'?'Manage':key==='reports'?'Review':null;
  const rows=items.map(r=>{
    const [first,...others]=fields(key,r);
    return `<tr><td><div class="recordTitle">${first}</div>
      <button class="ref" title="Copy record ID" data-copy="${esc(r.id)}" aria-label="Copy record ID ${esc(r.id)}">${esc(r.id.slice(0,8))}</button></td>
      ${[...others,date(r.createdAt)].map((cell,i)=>`<td data-label="${columns[key][i+1]}">${cell}</td>`).join('')}
      ${action?`<td class="openRecord"><button data-review="${key==='members'?'members':'disputes/'+esc(r.source)}/${esc(r.id)}"
        aria-label="${action} ${first} ${esc(r.id.slice(0,8))}">${action}${icon('right')}</button></td>`:''}</tr>`;
  }).join('');
  const empty=`<div class="empty">${icon(key)}<h2>${narrowed||page>1?'No matching records':'No records yet'}</h2>
    ${narrowed||page>1?'<button data-reset>Clear filters</button>':'New records will appear here.'}</div>`;
  return `<div class="sheet">${rows?`<div class="scroll"><table class="records"><thead><tr>${columns[key].map(name=>`<th scope="col">${name}</th>`).join('')}${action?'<th scope="col" aria-label="Actions"></th>':''}</tr></thead>
    <tbody>${rows}</tbody></table></div>`:empty}
    <div class="paging"><span>${rows?`${num(pos+1)}–${num(pos+items.length)}`:'0 results'} · Page ${num(page)}</span>
    <button data-page="${page-1}" aria-label="Previous page" ${page===1?'disabled':''}>${icon('left')}</button>
    <button data-page="${page+1}" aria-label="Next page" ${hasMore?'':'disabled'}>${icon('right')}</button></div></div>
    <p class="note">Select a short ID to copy the full reference. Dates use UTC.</p>`;
}
