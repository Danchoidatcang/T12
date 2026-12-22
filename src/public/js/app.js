/* ClubHub Task 1.8. Same-origin REST client. Session and authorization belong to the server. */
'use strict';
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const page = document.body.dataset.page;
  const home = {GUEST:'/index.html', MEMBER:'/member/events.html', CLUB_ADMIN:'/board/overview.html'};
  const roleLabel = {GUEST:'Guest', MEMBER:'Member', CLUB_ADMIN:'Board'};
  const zone = 'Asia/Ho_Chi_Minh';
  const messageBox = $('#page-message');
  const banner = (message, success = false) => {
    messageBox.textContent = message || '';
    messageBox.hidden = !message;
    messageBox.classList.toggle('success', success);
  };
  function element(tag, className, content) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (content !== undefined && content !== null) e.textContent = String(content);
    return e;
  }
  function block(parent, ...children) { parent.append(...children); return parent; }
  function button(label, run, className = 'button pill', disabled = false) {
    const b = element('button', className, label);
    b.type = 'button'; b.disabled = disabled;
    if (run) b.addEventListener('click', () => run(b));
    return b;
  }
  function link(label, href, className = 'button secondary pill') {
    const a = element('a', className, label); a.href = href; return a;
  }
  const id = value => {
    const n = Number(value);
    if (!Number.isSafeInteger(n) || n < 1) throw new Error('Invalid or missing identifier.');
    return n;
  };
  const queryId = () => id(new URLSearchParams(location.search).get('id'));
  const showDate = value => {
    if (!value) return '—';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-GB', {timeZone:zone, day:'numeric', month:'short', year:'numeric'}).format(date);
  };
  const showTime = value => {
    if (!value || !Number.isFinite(new Date(value).getTime())) return '—';
    return new Intl.DateTimeFormat('en-GB', {timeZone:zone, hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).format(new Date(value));
  };
  const eventTime = value => showDate(value) + ' | ' + showTime(value);
  const slots = e => e.registeredCount + '/' + e.capacity;
  const rate = (p, n) => n > 0 ? Math.round(p * 100 / n) : 0;
  const titleCase = value => String(value || 'Unknown').toLowerCase().replace(/(^|\s|_)(\w)/g, (_, space, ch) => (space === '_' ? ' ' : space) + ch.toUpperCase());
  const pill = (value, label = titleCase(value)) => {
    const styles = {'REGISTERED':'registered neutral','EVENT CANCELLED':'cancelled','ATTENDED':'present','PRESENT':'present','ABSENT':'absent','APPROVED':'approved','REJECTED':'rejected','PENDING':'pending','NEW':'new','ACTIVE':'active','UPCOMING':'upcoming','STARTED':'started','CANCELLED':'cancelled','FULL':'full'};
    return element('span','status ' + (styles[String(value).toUpperCase()] || 'neutral'),label);
  };
  class ApiError extends Error {
    constructor(status, data) {
      super(typeof data?.message === 'string' ? data.message : 'Request failed (' + status + ').');
      this.status = status; this.code = data?.code; this.data = data;
    }
  }
  function isExpired(error) {
    return /SESSION.*EXPIRED/i.test(String(error.code || '') + ' ' + error.message);
  }
  async function api(path, {method = 'GET', body, publicRequest = false, credentialsRequest = false} = {}) {
    const options = {method, credentials:'same-origin', headers:{Accept:'application/json'}, cache:'no-store'};
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    let res;
    try { res = await fetch('/api' + path, options); }
    catch { throw new Error('Cannot connect to the ClubHub server. Please try again.'); }
    let data;
    if (res.status !== 204) {
      if (res.headers.get('content-type')?.includes('application/json')) {
        try { data = await res.json(); } catch { data = undefined; }
      }
    }
    if (!res.ok) {
      const error = new ApiError(res.status, data);
      if (!publicRequest && !credentialsRequest) {
        if (res.status === 401 || isExpired(error)) location.replace(isExpired(error) ? '/session-expired.html' : '/login.html');
        else if (res.status === 403) location.replace('/403.html');
      }
      throw error;
    }
    if (res.status !== 204 && data === undefined) throw new Error('The server returned an unexpected response.');
    return data;
  }
  async function me(optional = false) {
    try { return await api('/auth/me', {publicRequest:optional}); }
    catch (error) {
      if (optional && error.status === 401) {
        if (isExpired(error)) location.replace('/session-expired.html');
        return null;
      }
      throw error;
    }
  }
  function setUser(user) {
    $$('[data-user-name]').forEach(e => { e.textContent = user.fullName; });
    $$('[data-role]').forEach(e => { e.textContent = roleLabel[user.status] || user.status; });
  }
  function alertError(error) { banner(error.message || 'Something went wrong.'); }
  function updateKpis(values) {
    $$('.kpi > strong').forEach((e, i) => { e.textContent = values[i] ?? '—'; });
  }
  function row(tbody, values) {
    const tr = element('tr');
    for (const value of values) {
      const td = element('td');
      if (value instanceof Node) td.append(value);
      else td.textContent = value ?? '—';
      tr.append(td);
    }
    tbody.append(tr); return tr;
  }
  function emptyTable(tbody, text, cols) {
    const tr = tbody.insertRow(); const td = tr.insertCell();
    td.colSpan = cols; td.className = 'empty'; td.textContent = text;
  }
  function empty(parent, text) { parent.replaceChildren(element('p','empty',text)); }
  function loading(parent) { empty(parent,'Loading…'); }

  // Native dialog: cancellation never issues a request; confirmation resolves only once.
  const dialog = element('dialog');
  dialog.setAttribute('aria-labelledby','dialog-title');
  const dialogTitle = element('h2', '', 'Confirm'); dialogTitle.id = 'dialog-title';
  const dialogText = element('p'); const dialogActions = element('div','actions');
  const keep = button('Keep', () => dialog.close('keep'), 'button secondary');
  const yes = button('Confirm', () => dialog.close('confirm'), 'button');
  block(dialog,dialogTitle,dialogText,block(dialogActions,keep,yes));
  document.body.append(dialog);
  function confirmAction(title, description, keepText, confirmText) {
    if (dialog.open) return Promise.resolve(false);
    dialogTitle.textContent = title; dialogText.textContent = description;
    keep.textContent = keepText; yes.textContent = confirmText; yes.hidden = false;
    yes.classList.toggle('danger', title.startsWith('Cancel'));
    dialog.returnValue = 'keep';
    return new Promise(resolve => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {once:true});
      dialog.showModal(); keep.focus();
    });
  }
  function successDialog(text) {
    if (dialog.open) return;
    dialogTitle.textContent = text; dialogText.textContent = '';
    keep.textContent = 'OK'; yes.hidden = true; dialog.returnValue = 'keep';
    dialog.showModal(); keep.focus();
  }
  let mutationPending = false;
  async function mutate(b, action, refresh, success, modal = false) {
    if (mutationPending) return;
    mutationPending = true;
    const wasDisabled = b?.disabled;
    if (b) { b.disabled = true; b.setAttribute('aria-busy','true'); }
    banner('');
    let completed = false;
    try {
      await action();
      completed = true;
      if (success) {
        if (modal) successDialog(success);
        else banner(success,true);
      }
    } catch (error) { alertError(error); }
    // Refresh after rejected stale-capacity / state requests as well, without declaring success.
    if (refresh) {
      try { await refresh(); }
      catch (error) {
        banner(completed ? 'Saved, but the updated data could not be loaded. Reload the page.' : error.message);
      }
    }
    if (b) {
      b.removeAttribute('aria-busy');
      // When refresh successfully replaced the button, leave its server-derived state alone.
      if (b.isConnected) b.disabled = wasDisabled;
    }
    mutationPending = false;
  }
  async function logout(b) {
    if (!(await confirmAction('Log out?', 'You will need to log in again.', 'Stay signed in','Log out'))) return;
    await mutate(b instanceof HTMLButtonElement ? b : null, async () => {
      const answer = await api('/auth/logout',{method:'POST',publicRequest:true});
      location.assign(answer.next === '/login.html' ? answer.next : '/login.html');
    });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-logout]');
    if (a) { e.preventDefault(); logout(a).catch(alertError); }
  });

  function clearErrors(form) {
    $$('.field-error',form).forEach(e => { e.hidden = true; e.textContent = ''; });
    $$('[aria-invalid]',form).forEach(e => e.removeAttribute('aria-invalid'));
  }
  function fieldError(input, text) {
    if (!input) return;
    const error = document.getElementById(input.id + '-error');
    if (error) { error.textContent = text; error.hidden = !text; }
    input.setAttribute('aria-invalid', 'true');
  }
  function validate(form) {
    clearErrors(form);
    let first;
    for (const input of $$('input,textarea',form)) {
      let error = '';
      if (input.required && !input.value.trim()) error = 'This field is required.';
      else if (input.type === 'email' && input.validity.typeMismatch) error = 'Enter a valid email address.';
      else if (input.minLength > 0 && input.value.length < input.minLength) error = 'Password must be at least 8 characters.';
      else if (input.maxLength > 0 && input.value.length > input.maxLength) error = 'This value is too long.';
      else if (input.type === 'number' && (!Number.isSafeInteger(Number(input.value)) || Number(input.value) < 1)) error = 'Capacity must be a positive whole number.';
      else if (!input.validity.valid) error = input.validationMessage;
      if (!error && input.name === 'confirm' && input.value !== form.elements.password.value) error = 'Passwords do not match.';
      if (error) { fieldError(input,error); first ||= input; }
    }
    if (first) first.focus();
    return !first;
  }
  function serverFormError(form,error) {
    const fields = error.data?.errors || error.data?.details;
    if (fields && typeof fields === 'object' && !Array.isArray(fields)) {
      Object.entries(fields).forEach(([key,value]) => {
        const field = form.elements.namedItem(key);
        if (field instanceof HTMLElement && typeof value === 'string') fieldError(field,value);
      });
    }
    if (/EMAIL.*IN.*USE|EMAIL.*EXIST/i.test(String(error.code))) fieldError(form.elements.email,error.message);
    if (/CAPACITY/i.test(String(error.code))) fieldError(form.elements.capacity,error.message);
    alertError(error);
  }
  function wireForm(form, submit) {
    form.noValidate = true;
    form.addEventListener('input', e => {
      if (e.target.id) {
        const field = document.getElementById(e.target.id + '-error');
        if (field) {field.textContent = ''; field.hidden = true;}
        e.target.removeAttribute('aria-invalid');
      }
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (mutationPending || !validate(form)) return;
      const b = $('button[type="submit"]',form); mutationPending = true;
      b.disabled = true; b.setAttribute('aria-busy','true'); banner('');
      try { await submit(form.elements); }
      catch (error) { serverFormError(form,error); }
      finally { mutationPending = false; b.disabled = false; b.removeAttribute('aria-busy'); }
    });
    form.inert = false;
  }
  function login() {
    wireForm($('[data-form="login"]'), async f => {
      const r = await api('/auth/login',{method:'POST',credentialsRequest:true,body:{email:f.email.value.trim(),password:f.password.value}});
      const next = home[r.user?.status];
      if (!next) throw new Error('Unknown account role.');
      location.assign(r.next === next ? r.next : next);
    });
    if (new URLSearchParams(location.search).get('result') === 'account-created') banner('Account created. Please log in.', true);
  }
  function signup() {
    wireForm($('[data-form="signup"]'), async f => {
      await api('/auth/register',{method:'POST',credentialsRequest:true,body:{fullName:f.fullName.value.trim(),email:f.email.value.trim(),password:f.password.value,confirm:f.confirm.value}});
      location.assign('/login.html?result=account-created');
    });
  }

  async function landing() {
    const cards = $('.event-cards');
    try {
      const events = await api('/events/public',{publicRequest:true});
      const user = await me(true);
      let applyHref = '/login.html', applyLabel = 'Apply to join';
      if (user) {
        const account = $('[data-account-actions]'); const name = element('div','user-info',user.fullName);
        const actions = element('small','',roleLabel[user.status] + ' · ');
        const out = link('Log out','#logout',''); out.dataset.logout = '';
        actions.append(out); name.append(actions); account.replaceChildren(name);
        if (user.status === 'GUEST') {
          const {application} = await api('/applications/mine');
          applyHref = application ? '/application-status.html' : '/apply.html';
          applyLabel = application ? 'Application status' : 'Apply to join';
        } else {
          applyHref = home[user.status]; applyLabel = user.status === 'MEMBER' ? 'Member events' : 'Board overview';
        }
      }
      const cta = $('[data-guest-cta]'); cta.href = applyHref; cta.textContent = applyLabel;
      cards.replaceChildren();
      if (!events.length) empty(cards,'No upcoming events.');
      for (const e of events) {
        const card = element('article','event-card');
        const details = block(element('div'),element('p','',eventTime(e.startTime)),element('p','',e.place));
        const action = !user ? link('Log in to register','/login.html','button small secondary') :
          user.status === 'MEMBER' ? link('View events','/member/events.html','button small secondary') :
          user.status === 'GUEST' ? link(applyLabel,applyHref,'button small secondary') :
          link('Board overview',home.CLUB_ADMIN,'button small secondary');
        cards.append(block(card,element('h3','',e.name),details,action));
      }
    } catch (error) { empty(cards,'Events could not be loaded.'); alertError(error); }
  }
  async function apply() {
    const user = await me();
    const {application} = await api('/applications/mine');
    if (application?.status === 'PENDING') { location.replace('/application-status.html'); return; }
    const f = $('[data-form="apply"]');
    f.elements.fullName.value = user.fullName;
    f.elements.universityEmail.value = user.email;
    wireForm(f, async fields => {
      await api('/applications',{method:'POST',body:{studentId:fields.studentId.value.trim(),universityEmail:fields.universityEmail.value.trim(),message:fields.message.value.trim()}});
      location.assign('/application-status.html');
    });
  }
  async function applicationStatus() {
    const user = await me();
    const {application:a} = await api('/applications/mine');
    const article = $('.application'); article.replaceChildren(element('h1','','Your application'));
    const actions = element('div','actions');
    if (!a) {
      article.append(element('p','','No membership application has been submitted.'));
      actions.append(link(user.status === 'GUEST' ? 'Apply to join' : 'Go to events',user.status === 'GUEST' ? '/apply.html' : home.MEMBER,'button'));
    } else {
      const status = a.status;
      article.append(pill(status),element('p','',({PENDING:'Your application is waiting for review.',APPROVED:'You are now a member of Design Club.',REJECTED:'Your application was not approved. You can apply again.'})[status] || 'Application status'));
      const dl = element('dl','details');
      for (const [k,v] of [['Student ID',a.studentId],['University email',a.universityEmail],['Submitted',showDate(a.submittedAt)],['Message',a.message || '—']]) {
        dl.append(element('dt','',k),element('dd','',v));
      }
      if (a.decidedAt) dl.append(element('dt','','Decided'),element('dd','',showDate(a.decidedAt)));
      article.append(dl);
      if (status === 'APPROVED' && user.status === 'MEMBER') actions.append(link('Go to events',home.MEMBER,'button'));
      else if (status === 'REJECTED' && user.status === 'GUEST') actions.append(link('Apply again','/apply.html','button'));
    }
    actions.append(link('Back to home',home[user.status] || '/index.html','button secondary'));
    article.append(actions);
  }

  async function memberEvents() {
    const next = $('[data-next-event]'), upcoming = $('[data-upcoming-events]');
    const refresh = async () => {
      const events = await api('/events/upcoming');
      next.replaceChildren(); upcoming.replaceChildren();
      const first = events.find(e => e.isNext);
      const eventButton = e => {
        const disabled = Boolean(e.registeredByMe || e.isFull);
        const b = button(e.registeredByMe?'Registered':e.isFull?'Full':'Register', async b => {
          await mutate(b,() => api('/events/' + id(e.eventId) + '/registrations',{method:'POST'}),refresh,'Registration successful.');
        },'button pill',disabled);
        if (e.registeredByMe) b.dataset.state = 'registered';
        b.setAttribute('aria-label',b.textContent + ' for ' + e.name);
        return b;
      };
      if (first) {
        const detail = block(element('div'),element('p','',eventTime(first.startTime) + ' | ' + first.place),element('p','',slots(first) + ' spots taken'));
        next.append(element('h3','',first.name),block(element('div','next-details'),detail,eventButton(first)));
      } else empty(next,'No upcoming events.');
      const rest = events.filter(e => !e.isNext);
      if (!rest.length) empty(upcoming,'No other upcoming events.');
      for (const e of rest) {
        upcoming.append(block(element('article','list-row upcoming-row'),
          block(element('div'),element('h3','',e.name),element('p','',eventTime(e.startTime) + ' | ' + e.place)),
          block(element('div','actions'),element('span','',slots(e)),eventButton(e))));
      }
    };
    await refresh();
  }
  async function memberRecord() {
    const [regTable,historyTable] = $$('tbody');
    const refresh = async () => {
      const r = await api('/registrations/mine');
      updateKpis([r.eventsAttended,r.attendanceRate + '%',r.upcomingRegistrations]);
      regTable.replaceChildren(); historyTable.replaceChildren();
      if (!r.registrations.length) emptyTable(regTable,'No upcoming registrations.',4);
      for (const reg of r.registrations) {
        const act = reg.canCancel ? button('Cancel',async b => {
          if (!(await confirmAction('Cancel registration?', 'Your registration for ' + reg.eventName + ' will be removed.','Keep registration','Yes, cancel registration'))) return;
          await mutate(b,() => api('/registrations/' + id(reg.registrationId),{method:'DELETE'}),refresh,'Cancelled successfully!',true);
        },'button secondary pill') : '—';
        row(regTable,[reg.eventName,eventTime(reg.startTime),pill(reg.status,reg.status),act]);
      }
      if (!r.history.length) emptyTable(historyTable,'No participation history.',3);
      for (const h of r.history) row(historyTable,[h.eventName,eventTime(h.startTime),pill(h.status,h.status)]);
    };
    await refresh();
  }
  function memberProfile(user) {
    const dd = $$('.profile-fields dd');
    dd[0].textContent = user.fullName;
    dd[1].textContent = user.studentId || '—';
    dd[2].textContent = user.email;
    dd[3].replaceChildren(pill('APPROVED'));
  }
  function requestList(data, refresh) {
    const box = $('[data-requests]');
    box.replaceChildren();
    $$('[data-request-count]').forEach(e => { e.textContent = data.count; });
    $('[data-requests-empty]').hidden = data.items.length !== 0;
    for (const a of data.items) {
      const info = block(element('div'),element('h3','',a.applicantName),
        element('p','',a.studentId + ' | ' + a.universityEmail + ' | Applied ' + showDate(a.submittedAt)));
      const action = (decision,b) => mutate(b,() => api('/applications/' + id(a.id) + '/' + decision,{method:'POST'}),refresh,decision === 'approve' ? 'Application approved.' : 'Application rejected.');
      const approve = button('Approve', b => action('approve',b));
      const reject = button('Reject', b => action('reject',b),'button pill secondary');
      approve.setAttribute('aria-label','Approve ' + a.applicantName); reject.setAttribute('aria-label','Reject ' + a.applicantName);
      box.append(block(element('article','list-row'),info,block(element('div','actions'),approve,reject)));
    }
  }
  async function attendanceStats() {
    // ReportService has no participation endpoint in the supplied backend. Aggregate read-only sheets for Started events.
    const events = (await api('/admin/events')).filter(e => e.canViewAttendance);
    const sheets = [];
    for (let n=0;n<events.length;n+=4) {
      sheets.push(...await Promise.all(events.slice(n,n+4).map(e => api('/admin/events/' + id(e.eventId) + '/attendance'))));
    }
    const stats = sheets.map(sheet => ({name:sheet.event.name,rate:rate(sheet.summary.present,sheet.summary.registered)}));
    const exactRates = sheets.map(s => s.summary.registered ? 100*s.summary.present/s.summary.registered : 0);
    return {eventsHeld:sheets.length,average:exactRates.length ? Math.round(exactRates.reduce((a,b)=>a+b,0)/exactRates.length) : 0,stats};
  }
  async function overview() {
    const refresh = async () => {
      const [o, pending] = await Promise.all([api('/admin/overview'),api('/applications/pending')]);
      updateKpis([o.pendingRequests,o.members,o.nextEvent ? slots(o.nextEvent) : '—','—']);
      requestList(pending,refresh);
      const events = $('[data-overview-events]'); events.replaceChildren();
      if (!o.upcomingEvents.length) empty(events,'No upcoming events.');
      for (const e of o.upcomingEvents) events.append(block(element('article','list-row'),
        block(element('div'),element('h3','',e.name),element('p','',eventTime(e.startTime))),
        element('span','status',slots(e))));
      try { $$('.kpi > strong')[3].textContent = (await attendanceStats()).average + '%'; }
      catch (error) { banner('Overview loaded, but attendance statistics could not be loaded. ' + error.message); }
    };
    await refresh();
  }
  async function boardMembers() {
    const search = $('[data-member-search]');
    const tbody = $('.member-search-table tbody');
    let serial = 0, timer;
    async function list(keyword) {
      const stamp = ++serial;
      const m = await api('/admin/members?keyword=' + encodeURIComponent(keyword));
      if (stamp !== serial) return;
      $('.member-table h2 strong').textContent = '(' + m.total + ')';
      tbody.replaceChildren();
      $('[data-search-empty]').hidden = m.items.length !== 0;
      for (const u of m.items) row(tbody,[u.fullName,u.studentId,u.email,showDate(u.joinedAt),u.eventsAttended,pill(u.status)]);
    }
    const refresh = async () => {
      const pending = await api('/applications/pending');
      requestList(pending,refresh);
      await list(search.value);
    };
    search.addEventListener('input',() => {
      clearTimeout(timer); ++serial;
      timer = setTimeout(() => list(search.value.trim()).catch(alertError),250);
    });
    await refresh();
  }
  async function boardEvents() {
    const tbody = $('.event-table tbody');
    const refresh = async () => {
      const events = await api('/admin/events'); tbody.replaceChildren();
      if (!events.length) emptyTable(tbody,'No events.',5);
      for (const e of events) {
        const actions = element('div','table-actions');
        if (e.canViewAttendance) actions.append(link('View','/board/attendance.html?id=' + id(e.eventId)));
        if (e.canEdit) actions.append(link('Edit','/board/edit-event.html?id=' + id(e.eventId)));
        if (e.canCancel) actions.append(button('Cancel',async b => {
          if (!(await confirmAction('Cancel event?',e.name + ' will be cancelled. ' + e.registeredCount + ' registered members will see it as cancelled.','Keep event','Yes, cancel event'))) return;
          await mutate(b,() => api('/admin/events/' + id(e.eventId) + '/cancel',{method:'POST'}),refresh,'Cancelled successfully!',true);
        },'button secondary pill'));
        if (!actions.children.length) actions.textContent = '—';
        row(tbody,[e.name,eventTime(e.startTime),slots(e),pill(e.status),actions]);
      }
    };
    await refresh();
    const result=new URLSearchParams(location.search).get('result');
    if (result === 'event-created') banner('Event created.',true);
    if (result === 'event-updated') banner('Event updated.',true);
  }
  function vietnamParts(value) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).map(p=>[p.type,p.value]));
    return {date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute};
  }
  async function eventForm(edit) {
    const f = $('[data-form="event"]');
    let old, eventId, original;
    if (edit) {
      eventId=queryId(); old=await api('/admin/events/'+eventId);
      if (!old.canEdit) throw new Error('This event can no longer be edited.');
      const parts=vietnamParts(old.startTime); original=parts;
      f.elements.eventName.value=old.name; f.elements.date.value=parts.date; f.elements.time.value=parts.time;
      f.elements.place.value=old.place; f.elements.capacity.value=old.capacity; f.elements.description.value=old.description || '';
      const hint=$('.hint',f); if (hint) hint.textContent='Currently ' + old.registeredCount + ' registered';
    }
    wireForm(f, async fields => {
      const sameStart = edit && fields.date.value === original.date && fields.time.value === original.time;
      const startTime = sameStart ? old.startTime : new Date(fields.date.value + 'T' + fields.time.value + ':00+07:00').toISOString();
      const payload={name:fields.eventName.value.trim(),startTime,place:fields.place.value.trim(),capacity:Number(fields.capacity.value),description:fields.description.value.trim()};
      await api('/admin/events' + (edit ? '/'+eventId : ''),{method:edit?'PUT':'POST',body:payload});
      location.assign('/board/events.html?result='+(edit?'event-updated':'event-created'));
    });
  }
  async function attendance() {
    const eventId=queryId(), tbody=$('.attendance-table tbody'), open=$('[data-open-checkin]');
    let checkinOpen=false, currentSheet;
    const render = sheet => {
      currentSheet=sheet;
      $('.board-heading h1').textContent=sheet.event.name;
      $('.event-date-chip').textContent=eventTime(sheet.event.startTime) + ' | ' + sheet.event.place;
      updateKpis([sheet.summary.registered,sheet.event.capacity,rate(sheet.summary.present,sheet.summary.registered)+'%']);
      tbody.replaceChildren();
      if (!sheet.rows.length) emptyTable(tbody,'No registered members.',4);
      for (const r of sheet.rows) {
        const present=r.status==='PRESENT';
        const action=button(present?'Undo':'Check-in', async b => {
          await mutate(b,() => api('/admin/registrations/'+id(r.registrationId)+'/'+(present?'undo':'checkin'),{method:'POST'}),refresh,present?'Attendance undone.':'Check-in saved.');
        },'button secondary pill',!checkinOpen);
        action.setAttribute('aria-label',(present?'Undo':'Check-in')+' for '+r.memberName);
        row(tbody,[r.memberName,r.studentId,pill(r.status),action]);
      }
      open.disabled=checkinOpen || !sheet.rows.length;
      open.textContent=checkinOpen?'Check-in open':'Open check-in';
    };
    const refresh=async () => render(await api('/admin/events/'+eventId+'/attendance'));
    open.addEventListener('click',()=> { checkinOpen=true; render(currentSheet); });
    await refresh();
  }
  function statRow(label,text,percentage) {
    const track=element('div','stat-track'); track.setAttribute('role','img'); track.setAttribute('aria-label',text);
    const bar=element('div','stat-bar'); bar.style.width=Math.min(100,Math.max(0,percentage))+'%'; track.append(bar);
    return block(element('article','stat-row'),block(element('div','stat-label'),element('h3','',label),element('strong','',text)),track);
  }
  async function participation() {
    const [stats,members] = await Promise.all([attendanceStats(),api('/admin/members')]);
    updateKpis([stats.eventsHeld,stats.average+'%']);
    const [memBox,eventBox]=$$('[data-stat-rows]');
    const max=Math.max(1,...members.items.map(m=>Number(m.eventsAttended)));
    memBox.replaceChildren(); eventBox.replaceChildren();
    if (!members.items.length) empty(memBox,'No members.');
    if (!stats.stats.length) empty(eventBox,'No started events.');
    members.items.forEach(m=>memBox.append(statRow(m.fullName,m.eventsAttended+' events',m.eventsAttended/max*100)));
    stats.stats.forEach(e=>eventBox.append(statRow(e.name,e.rate+'%',e.rate)));
  }
  async function init() {
    switch (page) {
      case 'login': login(); return;
      case 'signup': signup(); return;
      case 'index': await landing(); return;
      case '403': case 'session-expired': return;
      case 'apply': await apply(); return;
      case 'application-status': await applicationStatus(); return;
      default: break;
    }
    // Page-guard middleware also enforces these roles server-side. Never infer roles from an email.
    const user=await me();
    const required=page.startsWith('member-')?'MEMBER':page.startsWith('board-')?'CLUB_ADMIN':null;
    if (required && user.status !== required) { location.replace('/403.html'); return; }
    setUser(user);
    const handlers={
      'member-events':memberEvents,'member-record':memberRecord,'member-profile':()=>memberProfile(user),
      'board-overview':overview,'board-members':boardMembers,'board-events':boardEvents,
      'board-create-event':()=>eventForm(false),'board-edit-event':()=>eventForm(true),
      'board-attendance':attendance,'board-participation':participation
    };
    if (handlers[page]) await handlers[page]();
  }
  init().catch(error => {
    alertError(error);
    // Explicit error for any tables still in their initial loading state.
    $$('tbody').forEach(t => {
      if (t.rows.length===1 && t.rows[0].textContent.trim()==='Loading…') {
        t.replaceChildren(); emptyTable(t,'Data could not be loaded.',t.closest('table').querySelectorAll('thead th').length);
      }
    });
  });
})();
