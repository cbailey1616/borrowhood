const paths = {
  overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  growth:'M3 20h18 M5 16v-4 M11 16V8 M17 16v-5 M3 8l7-5 6 4 5-5 M17 2h4v4',
  members:'M15 21v-2a6 5 0 0 0-6-5H8a6 5 0 0 0-6 5v2 M12.5 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M16 4a4 4 0 0 1 0 7.5 M17 14a6 5 0 0 1 5 5v2',
  neighborhoods:'M2 11l8-7 8 7 M4 10v10h12V10 M8 20v-6h4v6 M16 4l6 6v10h-2',
  listings:'M3 7l9-5 9 5v10l-9 5-9-5z M3.5 7.5L12 12l8.5-4.5 M12 12v10 M7.5 4.5l9 5',
  requests:'M6 4h12a2 2 0 0 1 2 2v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2 M9 2h6v4H9z M8 11h8 M8 15h5',
  exchanges:'M3 7h18l-5-5 M21 17H3l5 5',
  ideas:'M9 18c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9z M10 22h4 M12 18v-6l-2-2 M12 12l2-2',
  messages:'M21 11.5a9 9 0 0 1-9.5 9A10 10 0 0 1 7 19.4L2 21l1.6-5A9.5 9.5 0 1 1 21 11.5Z M8 10h8 M8 14h5',
  reports:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5z M12 8v4 M12 16h.01',
  health:'M2 12h5l3-9 4 18 3-9h5',
  logout:'M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5 M9 12h12l-5-5 M21 12l-5 5',
  close:'M5 5l14 14M19 5L5 19', menu:'M3 6h18 M3 12h18 M3 18h18',
  refresh:'M20 10a8.5 8.5 0 0 0-15-4L3 9 M3 4v5h5 M4 14a8.5 8.5 0 0 0 15 4l2-3 M21 20v-5h-5',
  export:'M12 3v12l5-5 M12 15l-5-5 M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
  done:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M7 12l3 3 7-7',
  right:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6', arrow:'M4 12h16l-6-6 M20 12l-6 6',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
  lock:'M7 10V7a5 5 0 1 1 10 0v3M5 10h14v11H5z M12 14v3',
  bell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5z M10 21h4',
  up:'M5 18 18 5 M7 5h11v11', down:'M5 6 18 19 M7 19h11V8',
};
export const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
export const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export const num = n => n == null ? '—' : Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
export const date = (d,year=true) => d ? new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:year?'numeric':undefined,timeZone:'UTC'}) : '—';
const time = new Intl.DateTimeFormat('en-US', { dateStyle:'medium', timeStyle:'short', timeZone:'UTC' });
export const stamp = value => value && Number.isFinite(Date.parse(value)) ? esc(time.format(new Date(value))) + ' UTC' : '';
export const label = name => esc(name?.replaceAll('_',' ').replace(/^./,x=>x.toUpperCase()) || '—');
export const tag = (text,color='') => `<span class="tag ${color}">${label(text)}</span>`;
export const link = (id,text) => `<a class="textLink" href="#${id}">${text}${icon('arrow')}</a>`;
export const percentage = (value,total) => total ? num(Math.round(value*100/total))+'%' : '—';
export const pair = (name,value) => `<div class="pair"><span>${name}</span><strong>${value}</strong></div>`;
export const panel = (title,body,hint='',corner='') => `<section class="panel"><div class="row"><h2>${title}</h2>${corner}</div>${body}${hint?`<p class="note">${hint}</p>`:''}</section>`;
export const meter = (n,max) => `<meter aria-label="${num(n)} of ${num(max)}" min="0" max="${Math.max(1,max)}" value="${n}"></meter>`;
export const stats = rows => `<div class="stats">${rows.map(([name,value,note=''])=>`<div><span>${name}</span><strong>${value}</strong><small>${note}</small></div>`).join('')}</div>`;
export const pages = {
  overview:['Overview',''],
  growth:['Growth & verification','Follow new members from sign-up to their first exchange request.'],
  members:['Members','Select a member to review reports, add a note or manage access.'],
  neighborhoods:['Neighborhoods','Explore local groups and their current membership.'],
  listings:['Listings','Offers to lend, sell or give away. Restricted titles stay private.'],
  requests:['Wanted','What neighbors are looking for. Restricted titles stay private.'],
  exchanges:['Exchanges','Track each request through pickup, return and completion.'],
  ideas:['Ideas','See which project checklists neighbors use and how often they connect to listings.'],
  messages:['Messages','Conversation volume and replies. Message content stays private.'],
  reports:['Disputes','Review missing items, damage and safety reports. Appeals appear first.'],
  health:['System health','Check API traffic, database capacity and background delivery.'],
};
export const filters = {
  members:['verified','unverified','suspended'],
  neighborhoods:['active','inactive'],
  listings:['active','available','paused','deleted'],
  requests:['open','expired','fulfilled','closed'],
  exchanges:['in_progress','pending','approved','picked_up','return_pending','overdue','completed','cancelled'],
  ideas:['linked','unlinked'],
  reports:['open','pending','ready','waiting','appeal','reviewed'],
};
export const sections = {Dashboard:['overview','growth'], Community:['members','neighborhoods','listings','requests','exchanges','ideas','messages'], Operations:['reports','health']};
