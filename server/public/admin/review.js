import { esc, icon, num, tag } from './ui.js';
import { accountStatus, issueName } from './records.js';
import { detailView } from './reviewViews.js';

const validPath = /^(?:members|disputes\/(?:return|safety))\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const removal = new Map([
  ['listing','This deletes the listing and its photos, and hides the discussion.'],
  ['request','This closes the request, removes its details and hides the discussion.'],
  ['discussion','This hides the comment and its replies.'],
  ['community_message','This removes the neighborhood message and its replies.'],
  ['message','This removes the reported message and its attached photo.'],
]);

// Show only decisions the server offers for this particular version of the record.
export function choices(data, member) {
  const target = member ? data.name : data.reportedName;
  const count = data.activeExchanges;
  const warning = count > 0 ? ` This could interrupt ${num(count)} active exchange${count === 1 ? '' : 's'}.` : '';
  const account = {
    suspend: ['Suspend account', `Suspend ${target}?`, 'They’ll be signed out on all devices and unable to use Borrowhood until an admin restores access.' + warning, 'Confirm suspension', true],
    restore: ['Restore account', `Restore access for ${target}?`, 'They can sign in again. Existing borrowing restrictions still apply.', 'Restore access'],
  };
  const options = member ? {
    note: ['Add note', `Add a note for ${target}`, 'This adds a permanent entry to the admin history.', 'Save note'],
    sign_out: ['Sign out everywhere', `Sign out ${target}?`, 'They’ll need to sign in again on every device. Their account will stay active.', 'Sign out member'],
    ...account,
  } : data.source === 'return' ? {
    confirm: ['Confirm non-return','Confirm the item wasn’t returned?',`This counts as a confirmed report against ${target}. Reports from multiple owners can restrict new borrowing.`,'Confirm non-return',true],
    dismiss: ['Dismiss report','Dismiss this report?', 'This closes the report without recording a non-return.','Dismiss report'],
    overturn: ['Accept appeal','Accept this appeal?', 'This dismisses the report and recalculates borrowing restrictions.','Accept appeal'],
    uphold: ['Deny appeal','Deny this appeal?', 'The non-return stays on record and any restrictions remain in place.','Deny appeal',true],
    ban: ['Restrict borrowing permanently',`Permanently restrict ${target}?`, 'They’ll lose access to new borrowing. Other account features stay available.','Restrict borrowing',true],
    restore: ['Restore borrowing',`Restore borrowing for ${target}?`,'This lifts the temporary hold on new borrowing.','Restore borrowing'],
  } : {
    dismiss: ['Dismiss report','Dismiss this report?', 'This closes the report and leaves the member and content unchanged.','Dismiss report'],
    reopen: ['Reopen report','Reopen this report?', 'The report will return to the review queue. Previous decisions stay in effect.','Reopen report'],
    remove_content: ['Remove content','Remove the reported content?',(removal.get(data.contentType) || '') + ' You can’t undo this from the dashboard.','Remove content',true],
    ...account,
  };
  if (data.selfCase || (member && data.admin)) return [];
  return Object.entries(options).filter(([key]) => data.actions?.includes(key)).map(([action,[name,title,detail,submit,danger]]) =>
    ({ action, name, title, detail, submit, danger }));
}

const alert = msg => `<div class="reviewNotice" role="alert">${esc(msg)}</div>`;
const reload = '<button type="button" data-reload>Reload record</button>';
const feedback = msg => msg ? `<div class="reviewSuccess" role="status">${icon('done')}${esc(msg)}</div>` : '';
const errorText = err => err.status === 429 ? 'Please wait a minute before trying again.' :
  [400,403,404,409].includes(err.status) ? err.message : 'Couldn’t load this record. Check your connection and try again.';

export function confirmation(data, option) {
  const shared = data.source === 'return';
  const min = data.source === 'safety' ? 3 : 10;
  const visibility = shared ? 'The owner and borrower will both be notified and can read your note.' : 'Only admins can read this note.';
  const subject = data.source ? [data.title, data.reportedName] : [data.name];
  const reference = data.id ? `${data.source ? 'Case' : 'Member'} ${data.id.slice(0, 8)}` : '';
  const context = [...subject, reference].filter(Boolean).map(value => `<bdi>${esc(value)}</bdi>`).join(' · ');
  return `<form class="reviewForm">
    <h2 id="reviewTitle" tabindex="-1">${esc(option.title)}</h2>
    <p class="reviewNotice">${context}</p>
    <p>${esc(option.detail)}</p>
    <label for="reviewNote">${shared ? 'Decision note' : option.action === 'note' ? 'Admin note' : 'Reason'}</label>
    <p id="reviewVisibility" class="${shared ? 'reviewNotice' : 'note'}">${visibility}</p>
    <textarea id="reviewNote" name="note" required minlength="${min}" maxlength="2000" rows="5"
      aria-describedby="reviewVisibility reviewLength" autocomplete="off"></textarea>
    <small id="reviewLength">At least ${min} characters</small>
    <div class="reviewError"></div>
    <div class="reviewButtons">
      <button type="button" data-cancel>Cancel</button>
      <button type="submit" class="primary${option.danger ? ' danger' : ''}">${option.submit}</button>
    </div>
  </form>`;
}

export function createReviewer(dialog, api, refresh, expired) {
  let generation=0, stack=[], data, pending=false, selected, member, scroll=0;
  const find = selector => dialog.querySelector(selector);
  const current = () => stack.at(-1);

  function reset() {
    const origin=stack[0];
    generation++;
    data=selected=null;
    pending=false;
    stack=[];
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
    if (origin) {
      const trigger=document.querySelector(`#data [data-review="${origin}"]`);
      (trigger || document.querySelector('#pageTitle'))?.focus({preventScroll:true});
    }
  }

  function paint(label, html, actions='') {
    dialog.innerHTML=`<div class="reviewBar">
      ${stack.length > 1 && !selected ? `<button type="button" class="iconBtn" data-back aria-label="Back to previous record">${icon('left')}</button>` : ''}
      <span>${esc(label)}</span><span class="spacer"></span>
      <button type="button" class="iconBtn" data-close aria-label="Close review">${icon('close')}</button>
    </div><div class="reviewBody">${html}</div>${actions}`;
    if (!dialog.open) dialog.showModal();
    find('#reviewTitle')?.focus({preventScroll:true});
  }

  function detail(message='') {
    const kind = member ? 'Member' : issueName(data.issue);
    const title = member ? data.name : data.title;
    const badge = member ? accountStatus(data.status) : data.queueStatus === 'appeal' ? 'Appeal pending' : data.status;
    const buttons=choices(data, member).map(o =>
      `<button type="button" data-action="${o.action}" class="${o.danger ? 'caution' : ''}">${o.name}</button>`).join('');
    paint(kind + ' · ' + data.id.slice(0,8),
      `${feedback(message)}<div class="reviewHeading">
        <h2 id="reviewTitle" dir="auto" tabindex="-1">${esc(title)}</h2>
        ${tag(badge,['suspended','Appeal pending'].includes(badge)?'warn':'')}
      </div>${detailView(data,member)}`,
      buttons ? `<div class="reviewButtons reviewTray">${buttons}</div>` : '');
  }

  async function show(message='') {
    const path=current(), id=++generation;
    member=path.startsWith('members/');
    data=selected=null;
    paint(member?'Member':'Dispute', '<h2 id="reviewTitle" tabindex="-1" role="status">Loading…</h2>');
    try {
      const result=await api(path);
      if (id!==generation) return;
      if (result?.id !== path.split('/').at(-1) || (!member && result.source !== path.split('/')[1])) throw new Error();
      data=result;
      detail(message);
    } catch (err) {
      if (id!==generation) return;
      if (err.status===401) return expired();
      data=null;
      paint(member?'Member':'Dispute',`${feedback(message)}<h2 id="reviewTitle" tabindex="-1">Record unavailable</h2>
        ${alert(errorText(err))}${reload}`);
    }
  }
  function open(path) {
    if (!validPath.test(path) || pending) return;
    // A case links back to its members. Avoid building loops in the back stack.
    const prior=stack.indexOf(path);
    if (prior<0) stack.push(path);
    else stack.length=prior+1;
    return show();
  }

  dialog.addEventListener('cancel',event=>{event.preventDefault();if (!pending) reset();});
  dialog.addEventListener('click',event=>{
    if (pending) return;
    if (event.target===dialog && event.clientX < dialog.getBoundingClientRect().left && !selected) return reset();
    const button=event.target.closest('button');
    if (!button) return;
    const d=button.dataset;
    if ('close' in d) return reset();
    if ('back' in d && stack.length>1) {stack.pop();return show();}
    if ('reload' in d) return show();
    if (d.review) return open(d.review);
    if (d.photo) {
      const expanded=button.getAttribute('aria-expanded')==='true';
      button.setAttribute('aria-expanded',String(!expanded));
      button.scrollIntoView({block:'nearest'});
    }
    if ('cancel' in d && selected) {
      const key=selected.action;
      selected=null;
      detail();
      find('.reviewBody').scrollTop=scroll;
      find(`[data-action="${key}"]`)?.focus({preventScroll:true});
    }
    if (d.action && data) {
      selected=choices(data, member).find(o=>o.action===d.action);
      if (!selected) return;
      scroll=find('.reviewBody').scrollTop;
      paint(member?'Manage account':issueName(data.issue),confirmation(data,selected));
    }
  });

  dialog.addEventListener('submit',async event=>{
    event.preventDefault();
    if (pending || !selected || !data || event.target.querySelector('[type=submit]').disabled) return;
    const form=event.target, input=form.elements.note, error=find('.reviewError');
    const note=input.value.trim();
    if (Array.from(note).length < input.minLength) {
      error.innerHTML=alert(`Please write at least ${input.minLength} characters.`);
      input.focus();
      return;
    }
    const id=generation;
    pending=true;
    error.replaceChildren();
    dialog.querySelectorAll('button,textarea').forEach(el=>el.disabled=true);
    form.querySelector('[type=submit]').textContent='Saving…';
    try {
      const result=await api(current()+'/review',{action:selected.action,version:data.version,note});
      if (id!==generation) return;
      if (!result?.ok) throw new Error();
    } catch(err) {
      if (id!==generation) return;
      if (err.status===401) return expired();
      pending=false;
      dialog.querySelectorAll('button,textarea').forEach(el=>el.disabled=false);
      const submit=form.querySelector('[type=submit]');
      submit.textContent=selected.submit;
      const retry=[400,429].includes(err.status);
      submit.disabled=!retry;
      const msg=!err.status || err.status>=500 ? 'We couldn’t confirm this change. Reload to check the history before trying again.' : errorText(err);
      error.innerHTML=alert(msg)+(retry?'':reload);
      error.scrollIntoView({block:'nearest'});
      (retry ? input : find('[data-reload]')).focus({preventScroll:true});
      return;
    }
    pending=false;
    refresh();
    return show(selected.action==='note'?'Note saved.':member?'Account updated.':'Decision recorded.');
  });

  return {open, reset};
}
