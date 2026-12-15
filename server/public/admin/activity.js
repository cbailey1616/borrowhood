import { icon, num, date, esc, link, pair, panel, stats, meter, percentage, tag } from './ui.js';

const labels = {
  activeMembers:'Active members', signups:'New members', listings:'New listings',
  wants:'Wanted posts', requests:'Exchange requests', completed:'Completed exchanges',
  messages:'Messages', direct:'Direct messages', community:'Neighborhood chat',
  replies:'Thread replies', plans:'Ideas started', comments:'Post comments',
};
const comparisons = {
  members:['activeMembers','signups'], borrowing:['requests','completed'],
  posts:['listings','wants'], ideas:['plans','comments'],
  messages:['direct','community'], replies:['messages','replies'],
};
const charts = {members:'Members',borrowing:'Exchanges',posts:'Posts',ideas:'Ideas & comments',messages:'Conversations',replies:'Threads'};

function trend(n,prev) {
  if (n===prev) return '<span class="trend">No change</span>';
  const change = Math.round(100*Math.abs(n-prev)/prev);
  return `<span class="trend ${n>prev?'positive':'negative'}">${icon(n>prev?'up':'down')}${prev ? (change || '&lt;1')+'%' : 'New'}</span>`;
}

// Monotone between samples. The line passes through each measured point.
function line(points) {
  return points.map(([x,y],i) => {
    if (!i) return `M${x},${y}`;
    const [px,py] = points[i-1], w=(x-px)/3;
    const tangent = j => {
      if (!j || j===points.length-1) return 0;
      const a=points[j][1]-points[j-1][1], b=points[j+1][1]-points[j][1];
      return a*b<=0 ? 0 : Math.sign(a)*Math.min(Math.abs(a),Math.abs(b))/3;
    };
    return `C${px+w},${py+tangent(i-1)} ${x-w},${y-tangent(i)} ${x},${y}`;
  }).join('');
}

function spark(values) {
  const top = Math.max(...values,1);
  const stroke = line(values.map((n,i)=>[i*96/(values.length-1),32-29*n/top]));
  return `<svg class="spark" viewBox="0 0 96 36" aria-hidden="true">
    <path d="${stroke}L96 36H0Z" fill="currentColor" opacity=".09"/>
    <path d="${stroke}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}
function cards(o, fields) {
  const group = {activeMembers:'members', listings:'posts', requests:'borrowing', completed:'borrowing'};
  return `<div class="metrics">${fields.map(([key,section,color])=>`<button type="button" class="metric ${color}" data-chart="${group[key]}" title="Show ${labels[key].toLowerCase()} on chart">
    <div class="metricName"><span class="dotIcon">${icon(key==='completed'?'done':section)}</span><span>${key==='completed'?'Completed<span class="optional"> exchanges</span>':key==='requests'?'<span class="optional">Exchange requests</span><span class="short">Requests</span>':labels[key]}</span></div>
    <div class="metricValue"><b>${num(o.current[key])}</b>${spark(o.daily.slice(0,-1).map(d=>d[key]))}</div>
    <div class="change">${trend(o.current[key],o.previous[key])}<span>vs. ${num(o.previous[key])} prior</span></div>
  </button>`).join('')}</div>`;
}

function chartOptions(isChat,selected) {
  return `<select id="series" aria-label="Daily activity metrics">${Object.entries(charts).filter(([key])=>isChat===['messages','replies'].includes(key)).map(([key,name])=>`<option value="${key}" ${selected===key?'selected':''}>${name}</option>`).join('')}</select>`;
}
function chartPanel(isChat,selected) {
  return panel('Daily activity', '<div id="plot"></div>', '',chartOptions(isChat,selected));
}

export function drawChart(daily,series,index=daily.length-1) {
  const plot = document.querySelector('#plot');
  if (!plot) return;
  const keys = comparisons[series], width = Math.max(230, Math.floor(plot.clientWidth)), height=212;
  const max = Math.max(...daily.flatMap(d=>keys.map(k=>d[k])),1);
  const stepSize = 10**Math.floor(Math.log10(max/4));
  const step = Math.max(1, Math.ceil(Math.ceil(max/(4*stepSize))*stepSize));
  const top=4*step, left=num(top).length*7+9, right=width-21, base=height-28;
  const axisX = i => left + (right-left)*i/(daily.length-1);
  const axisY = n => base - (base-12)*n/top;
  const ticks = Math.min(daily.length,width>570?7:width>380?5:3);
  const axis = Array.from({length:5},(_,i)=>`<path d="M${left} ${axisY(step*i)}H${right}" stroke="#e6e9e3" stroke-dasharray="4 4"/><text x="${left-9}" y="${axisY(step*i)+4}" text-anchor="end">${num(i*step)}</text>`).join('') +
    Array.from({length:ticks},(_,i)=>Math.round(i*(daily.length-1)/(ticks-1))).map(i=>`<text x="${axisX(i)}" y="${height-3}" text-anchor="middle">${date(daily[i].date,false)}</text>`).join('');
  const colors = ['#237459','#c47830'];
  const layers = keys.map((key,k)=>{
    const points=daily.map((day,i)=>[axisX(i),axisY(day[key])]);
    const d=line(points.slice(0,-1));
    const last=line(points.slice(-2));
    return `${k===0?`<path d="${d} V${base} H${left}Z" fill="url(#wash)"/>`:''}
      <path d="${d}" stroke="${colors[k]}" fill="none" stroke-width="2.45" stroke-linejoin="round"/>
      <path d="${last}" stroke="${colors[k]}" fill="none" stroke-width="2" stroke-dasharray="3 4"/>`;
  }).join('');
  plot.innerHTML=`<div class="legend">${keys.map(key=>`<span>${labels[key]} <b></b></span>`).join('')}<strong></strong></div>
    <svg id="graph" viewBox="0 0 ${width} ${height}" tabindex="0" role="slider" aria-label="Explore days with the arrow keys" aria-valuemin="1" aria-valuemax="${daily.length}">
    <defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#69b493" stop-opacity=".32"/><stop offset="100%" stop-color="#69b493" stop-opacity=".02"/></linearGradient></defs>
    ${axis}${layers}<g id="cursor"></g></svg>`;
  const graph=plot.querySelector('#graph'), cursor=plot.querySelector('#cursor');
  function focusDay(i) {
    index=Math.min(Math.max(i,0),daily.length-1);
    const day=daily[index], x=axisX(index);
    plot.querySelector('strong').textContent=date(day.date,false)+(index===daily.length-1?' · Partial':'');
    plot.querySelectorAll('b').forEach((el,k)=>{el.textContent=num(day[keys[k]]);});
    cursor.innerHTML=`<path d="M${x} 9V${base}" stroke="#94a399" stroke-dasharray="3 3"/>`+
      keys.map((key,k)=>`<circle cx="${x}" cy="${axisY(day[key])}" r="4.5" fill="${colors[k]}" stroke="#fff" stroke-width="2"/>`).join('');
    graph.setAttribute('aria-valuenow',index+1);
    graph.setAttribute('aria-valuetext',date(day.date)+', '+keys.map(key=>labels[key]+' '+num(day[key])).join(', '));
  }
  graph.onpointermove=graph.onpointerdown=e=>{
    const bounds=graph.getBoundingClientRect();
    focusDay(Math.round(((e.clientX-bounds.left)*width/bounds.width-left)/(right-left)*(daily.length-1)));
  };
  graph.onkeydown=e=>{
    const position={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:daily.length-1};
    if (Object.hasOwn(position,e.key)) {e.preventDefault();focusDay(position[e.key]);}
  };
  focusDay(index);
}

function attention(t,health) {
  const queue = [
    ['disputes/open','reports','Open reports',t.openSafety+t.openReturns,'clay'],
    ['disputes/appeal','reports','Appeals',t.appeals,'honey'],
    ['exchanges/overdue','clock','Overdue returns',t.overdue,'clay'],
    ['exchanges/pending','exchanges','Pending requests',t.pending,'honey'],
  ];
  return panel('Needs attention',`<div class="queue">${queue.map(([url,name,text,value,color])=>`<a href="#${url}" class="${value ? color : ''}">
    <span class="dotIcon">${icon(name)}</span>${text}<b>${num(value)}</b>${icon('right')}</a>`).join('')}</div>
    <a href="#health" class="statusLink ${health?.status==='ok'?'ok':'warn'}">${icon('health')}${health?.status==='ok'?'Systems healthy':health?.status==='attention'?'Check system health':'Health unavailable'}${icon('right')}</a>`);
}

export function overview(o,health,series) {
  const t=o.totals;
  const community=panel('Top neighborhoods',o.topCommunities.length?`<table class="compact"><thead><tr><th>Neighborhood</th><th>Members</th><th>Listings</th></tr></thead>
    <tbody>${o.topCommunities.map(c=>`<tr><td>${esc(c.name)}</td><td>${num(c.members)}</td><td>${num(c.listings)}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">No active groups with members yet.</p>','',link('neighborhoods','View all'));
  const snapshot=panel('Across Borrowhood',[
    ['members','Members',t.members],['members/verified','Verified members',t.verified],
    ['listings/available','Available listings',t.available],['requests/open','Open Wanted posts',t.openWants],
    ['exchanges/in_progress','Exchanges underway',t.inProgress],['exchanges/completed','Completed all time',t.completed],
  ].map(([id,text,n])=>`<a class="pair" href="#${id}"><span>${text}</span><strong>${num(n)}</strong></a>`).join(''),'','<span class="muted">Current</span>');
  return cards(o,[['activeMembers','members','leaf'],['listings','listings','blue'],['requests','exchanges','honey'],['completed','exchanges/completed','clay']])+
    `<div class="split">${chartPanel(false,series)}${attention(t,health)}${community}${snapshot}</div>
    <details><summary>How activity is counted</summary><p>Active members posted a listing, Wanted post or comment, started an Idea, made an exchange request or sent a message. Each person counts once per period. Comparisons use the preceding ${o.days} calendar days. Today is still in progress. All reporting days use UTC.</p></details>`;
}

export function messages(o,series) {
  const m=o.current;
  return stats([['Messages',num(m.messages),'Direct and neighborhood'],['Direct messages',num(m.direct),m.messages ? percentage(m.direct,m.messages)+' of messages' : 'Direct conversations'],['Neighborhood chat',num(m.community),m.messages ? percentage(m.community,m.messages)+' of messages' : 'Group conversations'],['Thread replies',num(m.replies),'Included in messages']])+
    `<div class="split">${chartPanel(true,series)}
    ${panel('Previous period',['direct','community','replies','comments'].map(key=>pair(labels[key],num(o.previous[key]))).join(''),'Post comments are tracked separately. There were '+num(m.comments)+' this period. Deleted messages are excluded.')}</div>`;
}

export function adoption(a) {
  const {cohort:c,purchases:p,identity:i,feed:f,social:s}=a;
  const milestones=[['Set their town',c.townSet],['Finished onboarding',c.onboarded],['Joined a neighborhood',c.joinedNeighborhood],['Verified identity',c.verified],['Shared a listing',c.listed],['Requested an item',c.requested]];
  return stats([['New members',num(c.signups),'Signed up this period'],['Onboarded',percentage(c.onboarded,c.signups),num(c.onboarded)+' new members'],['Feed viewers',num(f.viewers),'Last '+f.days+' days'],['Post taps',num(f.taps),num(f.tappers)+' distinct members']])+
    `<div class="grid">
    ${panel('New member milestones',milestones.map(([key,v])=>`<div class="milestone">${pair(key,num(v)+' · '+percentage(v,c.signups))}${meter(v,c.signups)}</div>`).join(''),'Current milestones for this sign-up group. Members can reach them in any order.')}
    ${panel('Identity checks',pair('Processing now',num(i.processing))+pair('Needs input now',num(i.requiresInput))+
      '<h3>Verification access</h3>'+pair('Apple purchases',num(p.production))+pair('Revoked access',num(p.productionRevoked))+pair('Free grants',num(p.freeGrants))+pair('Sandbox purchases / revocations',num(p.sandbox)+' / '+num(p.sandboxRevoked)),
      'Purchases, grants and revocations each use their own date in this period. Sandbox activity is separate.')}
    ${panel('Feed activity',pair('Member and post views',num(f.views))+pair('Member and post taps',num(f.taps))+pair('Members who tapped',num(f.tappers)),`Last ${f.days} days. A member viewing or tapping the same post more than once counts once per action.`)}
    ${panel('Connections',pair('Posts saved this period',num(s.saves))+pair('Members who saved',num(s.savers))+pair('Current friendships',num(s.friends))+pair('Pending friend requests',num(s.pending)),'Removed saves are excluded.')}
    </div>`;
}

const duration = n => n==null ? '—' : n>=86400 ? Math.floor(n/86400)+'d '+Math.floor(n/3600%24)+'h' : n>=3600 ? Math.floor(n/3600)+'h '+Math.floor(n/60%60)+'m' : n>=60 ? Math.floor(n/60)+'m '+Math.floor(n%60)+'s' : num(Math.floor(n))+'s';
const ms = n => n==null ? '—' : num(n)+' ms';
export function health(h) {
  const {traffic:t,database:d,push:p,jobs:j}=h;
  const state=h.status==='ok'?tag('Healthy','good'):tag(h.status,'warn');
  const pool = v=>num(v.total)+' / '+num(v.idle)+' / '+num(v.waiting);
  return stats([['API requests',num(t.requests),'Last 15 minutes'],['Server errors',num(t.errors),t.errorRate==null?'No traffic':num(t.errorRate)+'% of requests'],['Average response',ms(t.avgMs),'Slowest '+ms(t.maxMs)],['Database',d.ok?ms(d.latencyMs):'Offline','Latest probe']])+
    `<div class="grid">
    ${panel('Server',pair('Instance uptime',duration(h.uptimeSeconds))+pair('Database',d.ok?tag('Available','good'):tag('Unavailable','warn'))+pair('API connections',pool(d.api))+pair('Worker connections',pool(d.jobs)),'Connections show total / idle / waiting. Traffic covers this server instance and excludes dashboard requests.',state)}
    ${panel('Background work', (j?pair('Scheduler',j.schedulerActive?tag('Active','good'):tag('No leader','warn'))+pair('Rank updates waiting',num(j.ranksPending))+pair('Oldest rank update',duration(j.rankLagSeconds)):pair('Scheduler','Unavailable'))+
      (p?pair('Push jobs waiting',num(p.pending))+pair('Push queue delay',duration(p.lagSeconds))+pair('Awaiting receipt',num(p.awaitingReceipt)):pair('Push queue','Unavailable')),'Queue counts reflect the current backlog across all dates.')}
    ${panel('Push notifications',p?pair('Registered devices now',num(p.devices))+pair('Jobs created',num(p.created))+pair('Worker attempts',num(p.attempts))+pair('Provider receipts',num(p.delivered))+pair('Failed',num(p.failed))+pair('Suppressed',num(p.suppressed)):'<p>Delivery data unavailable.</p>','Jobs created in the last 24 hours. Receipts confirm provider acceptance.')}
    </div>`;
}

export function download(o) {
  const fields=['date',...Object.keys(labels)];
  const rows=[['Date (UTC)',...Object.values(labels)],...o.daily.map(d=>fields.map(k=>d[k]))];
  const file=new Blob([rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);
  a.download=`borrowhood-${o.days}d-${o.asOf.slice(0,10)}.csv`;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
