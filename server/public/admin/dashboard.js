import { icon, pages, sections, filters, date } from './ui.js';
import { overview, messages, drawChart, adoption, health, download } from './activity.js';
import { records, controls } from './records.js';
import { createReviewer } from './review.js';

const $ = selector => document.querySelector(selector);
const pane=$('#data'), nav=$('nav'), login=$('#login'), notice=$('#notice');
const shortcuts = ['refresh','menu','close','export','logout'];
for (const id of shortcuts) $('#'+id).innerHTML=icon(id);
const route = key => key==='reports'?'disputes':key;
nav.innerHTML=Object.entries(sections).map(([group,keys])=>`<div><small>${group}</small>${keys.map(k=>`<a href="#${route(k)}">${icon(k)}${pages[k][0]}</a>`).join('')}</div>`).join('');

let signedIn=false, expiryTimer, expires, version=0, loading=false;
let section, days=30, series='members', q='', filter='all', page=1, report;
const phone=matchMedia('(max-width: 940px)');
const reviewer=createReviewer($('#review'),api,()=>load(true,true),()=>lock('Your session ended. Sign in again.'));
function sidebar(open) {
  $('#console').classList.toggle('open',open);
  $('#menu').setAttribute('aria-expanded',String(open));
  $('#sidebar').inert=!open && phone.matches;
  $('#workspace').inert=open;
  $('#shade').hidden=!open;
  if(open) $('#close').focus();
}
$('#menu').onclick=()=>sidebar(true);
$('#close').onclick=$('#shade').onclick=()=>{sidebar(false);$('#menu').focus();};
phone.onchange=()=>sidebar(false);
document.addEventListener('keydown',e=>{
  if (e.key==='Escape' && !$('#shade').hidden) $('#close').click();
});
nav.addEventListener('click',e=>{
  const a=e.target.closest('a');
  if (a) {sidebar(false);if (a.hash===location.hash) navigate();}
});

async function api(path,body) {
  const res=await fetch('/api/admin/dashboard/'+path,{
    method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',
    headers:{'X-Borrowhood-Admin':'1',...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined, signal:AbortSignal.timeout(16000),
  });
  if (!res.ok) {
    const detail = [400,403,404,409].includes(res.status) ? await res.json().catch(()=>null) : null;
    throw Object.assign(new Error(detail?.error || 'Request failed'),{status:res.status});
  }
  return res.status===204?null:res.json();
}

function lock(message='') {
  version++;
  signedIn=loading=false;
  reviewer.reset();
  clearTimeout(expiryTimer);
  sidebar(false);
  $('#console').hidden=true;
  $('#gate').hidden=false;
  $('#account').textContent=$('.avatar').textContent=$('#tools').textContent=pane.textContent='';
  report=null;
  q='';
  document.title='Sign in · Borrowhood';
  notice.textContent=message;
  login.hidden=false;
  login.reset();
}

async function enter(session) {
  const {user,expiresAt}=session;
  expires=Date.parse(expiresAt);
  signedIn=true;
  clearTimeout(expiryTimer);
  expiryTimer=setTimeout(()=>lock('Your session ended. Sign in again.'),Math.max(0,expires-Date.now()));
  $('#gate').hidden=true;
  $('#console').hidden=false;
  $('#account').textContent=[user.firstName,user.lastName].filter(Boolean).join(' ')||'Borrowhood';
  $('.avatar').textContent=((user.firstName?.[0]||'')+(user.lastName?.[0]||'')).toUpperCase()||'B';
  navigate();
}

login.onsubmit=async event=>{
  event.preventDefault();
  const button=login.querySelector('button');
  const credentials=Object.fromEntries(new FormData(login));
  button.disabled=true;
  notice.textContent='Signing in…';
  try {
    await enter(await api('login',credentials));
  } catch (error) {
    notice.textContent=error.status===401?'Check your email, password and admin access.':
      error.status===429?'Too many attempts. Try again in 15 minutes.':'Sign-in is unavailable. Try again shortly.';
  } finally { button.disabled=false;login.elements.password.value=''; }
};
$('#logout').onclick=async()=>{
  $('#logout').disabled=true;
  try {await api('logout',{});lock('Signed out.');}
  catch {
    sidebar(false);
    showError('Could not confirm sign-out. Check your connection and sign out again.');
  } finally {$('#logout').disabled=false;}
};

function navigate() {
  if (!signedIn) return;
  reviewer.reset();
  const [slug,f]=location.hash.slice(1).split('/');
  const key=slug==='disputes'?'reports':slug;
  section=Object.hasOwn(pages,key)?key:'overview';
  filter=filters[section]?.includes(f)?f:section==='reports' && f!=='all'?'pending':'all';
  page=1;q='';
  series=section==='messages'?'messages':'members';
  sidebar(false);
  nav.querySelectorAll('a').forEach(a=>{
    if (a.hash==='#'+route(section)) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  const [name,intro]=pages[section];
  document.title=name+' · Borrowhood';
  $('#pageTitle').textContent=name;
  $('#pageTitle').focus({preventScroll:true});
  $('#intro').textContent=intro;
  $('#actions').hidden=!['overview','growth','messages'].includes(section);
  $('#export').hidden=section!=='overview';
  $('#tools').hidden=!filters[section];
  $('#tools').innerHTML=filters[section]?controls(section,filter):'';
  if (filters[section]) {
    $('#filter').onchange=()=>{
      filter=$('#filter').value;
      history.replaceState(null,'','#'+route(section)+(filter==='all'&&section!=='reports'?'':'/'+filter));
      page=1;load();
    };
    $('#search').onsubmit=e=>{
      e.preventDefault();
      q=$('#search input').value.trim();page=1;load();
    };
    $('#search input').oninput=e=>{if (q&&!e.target.value) {q='';page=1;load();}};
  }
  scrollTo(0,0);
  load();
}

function showError(text) {
  $('#problem').hidden=false;
  $('#problem').textContent=text;
}

async function load(quiet=false,afterDecision=false) {
  // A pre-decision refresh may still be in flight. Supersede it after a write.
  if (!signedIn || (quiet&&loading&&!afterDecision)) return;
  const id=++version;
  const view=section;
  loading=true;
  $('#refresh').disabled=$('#export').disabled=true;
  $('#problem').hidden=true;
  $('#sync').textContent='Updating…';
  $('.period').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.days===days)));
  if(!quiet) {
    pane.innerHTML='<div class="loading" role="status">Loading…</div>';
    report=null;
  }
  const period='?days='+days;
  const url=filters[view] ? 'records/'+view+'?'+new URLSearchParams({q,filter,page}) :
    view==='growth'?'adoption'+period:view==='health'?'health':'overview'+period;
  try {
    const [data,system]=await Promise.all([api(url),view==='overview'?api('health').catch(err=>{
      if (err.status===401 || err.status===403) throw err;
      return null;
    }):null]);
    if (id!==version) return;
    const focused=pane.contains(document.activeElement)?document.activeElement.id:null;
    const expanded=$('details')?.open;
    const offset=$('.scroll')?.scrollLeft;
    if (view==='overview'||view==='messages') {
      report=data;
      if (view==='overview') $('#intro').textContent=date(data.daily[0].date,false)+' – '+date(data.asOf)+' · UTC';
      pane.innerHTML=view==='overview'?overview(data,system,series):messages(data,series);
      $('#series').onchange=e=>{series=e.target.value;drawChart(data.daily,series);};
      drawChart(data.daily,series);
      if(expanded && $('details')) $('details').open=true;
    } else if (view==='growth') pane.innerHTML=adoption(data);
    else if (view==='health') pane.innerHTML=health(data);
    else pane.innerHTML=records(view,data,!!q||filter!=='all');
    if (quiet && offset && $('.scroll')) $('.scroll').scrollLeft=offset;
    if (quiet && focused) document.getElementById(focused)?.focus({preventScroll:true});
    const tick = new Date(data.asOf||Date.now());
    $('#sync').textContent='Updated '+tick.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
    $('#sync').title='Refreshes every minute while open';
  } catch(error) {
    if (id!==version) return;
    if ([401,403].includes(error.status)) return lock('Your session ended. Sign in again.');
    $('#sync').textContent='Refresh failed';
    const msg=error.status===429?'Too many requests. Wait a minute.':'Unable to update this view.';
    showError(msg+(quiet?' Previous values are still shown.':''));
    if(!quiet) pane.innerHTML='<button class="primary" data-retry>Try again</button>';
  } finally {
    if (id===version) {
      loading=false;
      $('#refresh').disabled=false;
      $('#export').disabled=!report;
    }
  }
}

$('#refresh').onclick=()=>load();
$('#export').onclick=()=>{if(report) download(report);};
$('.period').onclick=e=>{
  if (e.target.dataset.days) {days=+e.target.dataset.days;load();}
};
pane.onclick=async e=>{
  const button=e.target.closest('button') || e.target.closest('tr')?.querySelector('[data-review]');
  if(!button) return;
  if(button.dataset.review) return reviewer.open(button.dataset.review);
  if(button.dataset.chart && report) {
    series=button.dataset.chart;
    $('#series').value=series;
    drawChart(report.daily,series);
    $('#graph').focus({preventScroll:true});
    if (phone.matches) $('#plot').scrollIntoView({block:'center'});
  }
  if(button.hasAttribute('data-retry')) load();
  if(button.hasAttribute('data-reset')) {history.replaceState(null,'','#'+route(section)+(section==='reports'?'/all':''));navigate();}
  if(button.dataset.page) {page=+button.dataset.page;scrollTo(0,0);load();}
  if(button.dataset.copy) {
    try {await navigator.clipboard.writeText(button.dataset.copy);button.textContent='Copied';}
    catch {button.textContent=button.dataset.copy;}
    setTimeout(()=>{button.textContent=button.dataset.copy.slice(0,8);},4000);
  }
};
window.addEventListener('hashchange',navigate);
window.addEventListener('resize',()=>{if (report) drawChart(report.daily,series);});
setInterval(()=>{if(!document.hidden) load(true);},60000);
document.addEventListener('visibilitychange',()=>{
  if (signedIn&&!document.hidden) {
    if (Date.now()>=expires) lock('Your session ended. Sign in again.');
    else load(true);
  }
});
window.addEventListener('pagehide',()=>lock());
window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
api('session').then(enter).catch(err=>lock(err.status===401?'':'Could not check your session. Try signing in again.'));
