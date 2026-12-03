'use strict';
const $ = (s) => document.querySelector(s);
const NOW = new Date();
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const P = (s) => new Date(s);
const wd = (d) => d.toLocaleDateString('he-IL', { weekday: 'short' });
const dm = (d) => `${d.getDate()}/${d.getMonth() + 1}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dateLabel = (s) => { const d = P(s); return `${wd(d)} ${dm(d)}`; };
const dateTime = (s) => { const d = P(s); return `${wd(d)} ${dm(d)}, ${hm(d)}`; };
const daysUntil = (s) => Math.ceil((P(s).getTime() - NOW.getTime()) / 86400000);
const until = (s) => { const n = daysUntil(s); return n < 0 ? 'עבר' : n === 0 ? 'היום' : n === 1 ? 'מחר' : `בעוד ${n} ימים`; };
const DAYN = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

let D = null;
const course = (id) => D.courses.find((c) => c.id === id);
const dot = (id) => `<span class="dot" style="background:${course(id).color}"></span>`;
const tag = (id) => `<span class="tag">${dot(id)}${esc(course(id).name)}</span>`;

/* ---------- local state (only on this device) ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('lim.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lim.' + k, JSON.stringify(v)); } catch (e) { alert('לא ניתן לשמור בדפדפן הזה'); } },
};

/* ---------- crypto ---------- */
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function decryptData(pass, enc) {
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(enc.salt), iterations: enc.iter, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(enc.iv) }, key, b64(enc.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
async function load(pass) {
  const r = await fetch('data.enc.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('fetch');
  return decryptData(pass, await r.json());
}

/* ---------- views ---------- */
const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-8 9 8v10H3z"/></svg>',
  tasks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>',
  msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h18v12H8l-5 4z"/></svg>',
  mat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-6a3 3 0 00-3 3v13a2 2 0 012-2h7z"/></svg>',
  exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/></svg>',
};
const TABS = [['home', 'בית', ICONS.home], ['tasks', 'הגשות', ICONS.tasks], ['cal', 'יומן', ICONS.cal], ['plan', 'תוכנית', ICONS.plan], ['msg', 'הודעות', ICONS.msg], ['mat', 'חומרים', ICONS.mat], ['exam', 'בחינות', ICONS.exam]];
let tab = 'home';
const filt = { tasks: 'all', msg: 'all', mat: 'all' };
let calYM = { y: NOW.getFullYear(), m: NOW.getMonth() }, calSel = dayKey(NOW);

const item = (c, title, meta, side, href, extra) => `<div class="item" style="--cc:${course(c).color}"><div class="main"><div class="t">${href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(title)}</div><div class="m">${tag(c)}${meta ? ' · ' + esc(meta) : ''}</div>${extra || ''}</div>${side ? `<div class="side">${side}</div>` : ''}</div>`;
const chips = (key) => `<div class="chips" role="group" aria-label="סינון לפי קורס"><button class="chip" data-f="${key}" data-v="all" aria-pressed="${filt[key] === 'all'}">הכל</button>${D.courses.map((c) => `<button class="chip" data-f="${key}" data-v="${c.id}" aria-pressed="${filt[key] === c.id}">${dot(c.id)}${esc(c.name)}</button>`).join('')}</div>`;
const sortTasks = (a, b) => (a.done !== b.done ? (a.done ? 1 : -1) : a.done ? b.due.localeCompare(a.due) : a.due.localeCompare(b.due));
const openTasks = () => D.tasks.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due));
const taskSide = (t) => (t.done ? '<span class="ok">הוגש</span>' : `<strong class="${daysUntil(t.due) <= 3 ? 'urgent' : ''}">${until(t.due)}</strong>`);
const noteOf = (t) => (t.note && !t.done ? `<div class="n">${esc(t.note)}</div>` : '');

/* personal checklists: state[listId] = [{id,title,done}] */
function checklist(listId, seed) {
  const all = LS.get('lists', {});
  const items = all[listId] || seed || [];
  return `<div data-list="${esc(listId)}">${items.map((i) => `<label class="row ${i.done ? 'done' : ''}"><input type="checkbox" data-cb="${esc(listId)}" data-id="${esc(i.id)}" ${i.done ? 'checked' : ''}><span>${esc(i.title)}${i.detail ? ` <small class="muted">${esc(i.detail)}</small>` : ''}</span><button class="chip" data-del="${esc(listId)}" data-id="${esc(i.id)}" type="button" aria-label="מחיקה">מחיקה</button></label>`).join('')}<div class="add"><input data-in="${esc(listId)}" placeholder="הוספת פריט" aria-label="הוספת פריט"><button class="chip" data-add="${esc(listId)}" type="button">הוספה</button></div></div>`;
}
function listItems(listId, seed) { return LS.get('lists', {})[listId] || seed || []; }
function saveList(listId, items) { const all = LS.get('lists', {}); all[listId] = items; LS.set('lists', all); }
const seeds = () => ({
  subs: D.tasks.filter((t) => !t.done).map((t) => ({ id: 's-' + t.id, title: `${course(t.c).name}: ${t.title}`, detail: `עד ${dateTime(t.due)}`, done: false })),
  prep: D.exams.filter((x) => x.kind.includes('מועד')).map((x, i) => ({ id: 'p-' + i, title: `${course(x.c).name}: ${x.kind}`, detail: dateTime(x.when), done: false })),
});

function vHome() {
  const exams = D.exams.filter((x) => P(x.when) >= NOW).sort((a, b) => a.when.localeCompare(b.when)).slice(0, 4);
  const evs = D.events.filter((e) => P(e.e || e.s) >= NOW && e.k !== 'exam').sort((a, b) => a.s.localeCompare(b.s)).slice(0, 8);
  const msgs = [...D.messages].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  return `<h2><small>מה פתוח</small>הגשות פתוחות</h2>${openTasks().map((t) => item(t.c, t.title, 'עד ' + dateTime(t.due), taskSide(t), t.url, noteOf(t))).join('') || '<p class="muted">אין הגשות פתוחות.</p>'}
  <h2><small>הקרוב</small>השבוע הקרוב</h2>${evs.map((e) => item(e.c, e.t, e.e ? `${dateLabel(e.s)}, ${hm(P(e.s))} עד ${hm(P(e.e))}` : dateTime(e.s))).join('')}
  <h2><small>מהמרצים</small>הודעות אחרונות</h2>${msgs.map((m) => item(m.c, m.subj, `${m.from_}, ${dateLabel(m.date)}`, '', m.url)).join('')}
  <h2><small>בחינות</small>בחינות קרובות</h2>${exams.map((x) => item(x.c, x.kind, dateTime(x.when), '<span class="ok">רשומה</span>')).join('')}`;
}
function vTasks() {
  const sd = seeds();
  const shown = D.tasks.filter((t) => filt.tasks === 'all' || t.c === filt.tasks).sort(sortTasks);
  return `<h2><small>מתעדכן מ-Moodle</small>הגשות</h2>${chips('tasks')}${shown.map((t) => item(t.c, t.title, 'עד ' + dateTime(t.due), taskSide(t), t.url, noteOf(t))).join('')}
  <div class="note">בקורס מכניקת זורמים מופיעות 6 מטלות עם תאריכי הגשה מאביב 2026. כנראה נשאר מהשנה שעברה, ולכן הן לא נספרות כאן.</div>
  <h2><small>סימון שלך</small>סימנתי שהגשתי</h2>${checklist('subs', sd.subs)}<p class="muted" style="font-size:13px">הסימון כאן שלך בלבד. הסטטוס האמיתי מתעדכן מ-Moodle בכל רענון.</p>
  <h2><small>שלך, אפשר לסמן ולהוסיף</small>המשימות שלי לפי קורס</h2>${D.courses.map((c) => `<div class="tl" style="--cc:${c.color}"><h3>${dot(c.id)}${esc(c.name)}</h3>${checklist('t-' + c.id, taskSeed(c.id))}</div>`).join('')}`;
}
function taskSeed(cid) {
  const m = {
    fluid: [{ id: 'seed-tour', title: 'להירשם לסיור בשורק ולהוסיף ת״ז בקובץ ההרשמה', detail: 'הסיור ב-13/12, 10:00-14:00. בלי נרשמים הוא מתבטל', done: false }],
    mat: [{ id: 'seed-survey', title: 'לבחור נושא לעבודת הסקר', detail: 'הנושא עוד לא אושר', done: false }],
  };
  return m[cid] || [];
}
const gstamp = (s) => s.replace(/[-:]/g, '') + (s.length === 16 ? '00' : '');
function gcal(e) {
  const endL = e.e || (() => { const d = new Date(P(e.s).getTime() + 3600000); return `${dayKey(d)}T${hm(d)}`; })();
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(course(e.c).name + ': ' + e.t)}&dates=${gstamp(e.s)}/${gstamp(endL)}&ctz=Asia/Jerusalem`;
}
function vCal() {
  const first = new Date(calYM.y, calYM.m, 1), days = new Date(calYM.y, calYM.m + 1, 0).getDate();
  const by = {}; D.events.forEach((e) => { (by[e.s.slice(0, 10)] = by[e.s.slice(0, 10)] || []).push(e); });
  let cells = ''; for (let i = 0; i < first.getDay(); i++) cells += '<div></div>';
  for (let n = 1; n <= days; n++) {
    const k = `${calYM.y}-${pad(calYM.m + 1)}-${pad(n)}`, ev = by[k] || [];
    cells += `<button class="day ${k === dayKey(NOW) ? 'today' : ''}" data-day="${k}" aria-pressed="${calSel === k}"><span>${n}</span><span class="dots">${[...new Set(ev.map((e) => e.c))].slice(0, 4).map(dot).join('')}</span></button>`;
  }
  const list = (by[calSel] || []).sort((a, b) => a.s.localeCompare(b.s)), sd = P(calSel + 'T00:00');
  return `<h2><small>יומן</small>לוח שנה</h2><div class="cal-head"><button class="chip" data-cal="-1">חודש קודם</button><strong>${MONTHS[calYM.m]} ${calYM.y}</strong><button class="chip" data-cal="1">חודש הבא</button></div>
  <div class="grid">${['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map((w) => `<div class="wd">${w}</div>`).join('')}${cells}</div>
  <div class="sel">${wd(sd)} ${dm(sd)}</div>${list.length ? list.map((e) => item(e.c, e.t, e.e ? `${hm(P(e.s))} עד ${hm(P(e.e))}` : hm(P(e.s)) === '00:00' ? 'בחצות' : hm(P(e.s)), '', '', `<div class="n"><a href="${esc(gcal(e))}" target="_blank" rel="noopener">הוספה ליומן גוגל</a></div>`)).join('') : '<p class="muted">אין אירועים ביום הזה.</p>'}
  <p class="muted" style="font-size:13px">האירועים נלקחים מהיומן של Moodle ומתאריכי הבחינות. מערכת השעות המלאה מהידיעון עוד לא נכנסה.</p>`;
}
/* plan */
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
const fmtMin = (n) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
function buildPlan(busyW, days) {
  const hours = {}, out = [];
  const score = (c, day) => {
    let sc = 0.3;
    D.tasks.filter((t) => t.c === c && !t.done).forEach((t) => { const d = (P(t.due) - day) / 86400000; if (d >= -0.5 && d <= 7) sc += 6 / (Math.max(d, 0) + 1); });
    D.exams.filter((x) => x.c === c && x.kind.includes('מועד')).forEach((x) => { const d = (P(x.when) - day) / 86400000; if (d > 0 && d < 60) sc += 4 / (d / 7 + 1); });
    return sc - (hours[c] || 0) * 1.6;
  };
  for (let i = 0; i < days; i++) {
    const day = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + i), dow = day.getDay();
    if (dow === 6) continue;
    let from = 9 * 60; const to = dow === 5 ? 14 * 60 : 21 * 60;
    if (i === 0) from = Math.max(from, Math.ceil((NOW.getHours() * 60 + NOW.getMinutes() + 30) / 30) * 30);
    const key = dayKey(day), busy = [];
    D.events.filter((e) => e.s.slice(0, 10) === key && e.e).forEach((e) => busy.push([toMin(e.s.slice(11, 16)), toMin(e.e.slice(11, 16))]));
    busyW.filter((b) => b.day === dow).forEach((b) => busy.push([toMin(b.from), toMin(b.to)]));
    busy.sort((a, b) => a[0] - b[0]);
    const free = []; let cur = from;
    for (const [a, b] of busy) { if (a - cur >= 60) free.push([cur, Math.min(a, to)]); cur = Math.max(cur, b); }
    if (to - cur >= 60) free.push([cur, to]);
    const blocks = [];
    for (const [a, b] of free) { let st = a; while (b - st >= 60 && blocks.length < 3) { const len = Math.min(90, b - st); const c = D.courses.map((x) => x.id).sort((p, q) => score(q, day) - score(p, day))[0]; hours[c] = (hours[c] || 0) + len / 60; const nt = D.tasks.filter((t) => t.c === c && !t.done).sort((p, q) => p.due.localeCompare(q.due))[0]; blocks.push({ from: st, to: st + len, c, hint: nt ? 'להתקדם ב: ' + nt.title : 'חזרה על החומר ותרגול' }); st += len + 15; } }
    if (blocks.length) out.push({ day, key, blocks });
  }
  return out;
}
function vPlan() {
  const busy = LS.get('busy', []), done = LS.get('plan-done', {}), plan = buildPlan(busy, 10);
  return `<h2><small>שעות תפוסות</small>משמרות ועבודה</h2><p class="muted" style="font-size:14px">הוסיפי שעות קבועות בשבוע שבהן את לא פנויה, והתוכנית תתחשב בהן. הן נשמרות רק במכשיר הזה.</p>
  <div class="add" style="flex-wrap:wrap"><select id="bd" aria-label="יום">${DAYN.slice(0, 6).map((n, i) => `<option value="${i}">${n}</option>`).join('')}</select><input id="ba" type="time" value="16:00" aria-label="התחלה"><input id="bb" type="time" value="22:00" aria-label="סיום"><button class="chip" id="badd">הוספה</button></div>
  ${busy.map((x) => `<div class="row"><span>${DAYN[x.day]} ${x.from} עד ${x.to}</span><button class="chip" data-bdel="${x.id}">הסרה</button></div>`).join('') || '<p class="muted" style="font-size:14px">עוד לא הוספת שעות. התוכנית מניחה שהיום פנוי בין 9:00 ל-21:00, חוץ מזום שמופיע ביומן.</p>'}
  <h2><small>הצעה ל-10 הימים הקרובים</small>תוכנית לימוד</h2><div class="note">בלוקים של עד שעה וחצי בזמנים הפנויים, עד שלושה ביום, בלי שבת ובשישי עד 14:00. הקורס נבחר לפי הגשות קרובות ומבחנים. מערכת השעות המלאה מהידיעון עוד לא נכנסה, ולכן ייתכן שיחפפו שיעורים שלא מופיעים ביומן.</div>
  ${plan.map((p) => `<div class="sel">יום ${DAYN[p.day.getDay()]} ${dm(p.day)}</div>${p.blocks.map((b) => { const id = `${p.key}-${b.from}`; return `<div class="item" style="--cc:${course(b.c).color}"><div class="main"><div class="t" style="${done[id] ? 'text-decoration:line-through;opacity:.5' : ''}">${fmtMin(b.from)} עד ${fmtMin(b.to)}</div><div class="m">${tag(b.c)} · ${esc(b.hint)}</div></div><button class="chip" data-pdone="${id}" aria-pressed="${!!done[id]}">${done[id] ? 'בוצע' : 'סימון'}</button></div>`; }).join('')}`).join('')}`;
}
function vMsg() {
  const shown = D.messages.filter((m) => filt.msg === 'all' || m.c === filt.msg).sort((a, b) => b.date.localeCompare(a.date));
  return `<h2><small>מתעדכן מ-Moodle</small>הודעות מהמרצים</h2>${chips('msg')}${shown.map((m) => item(m.c, m.subj, `${m.from_}, ${dateLabel(m.date)}`, '', m.url, `<div class="n ${m.body ? '' : 'muted'}">${esc(m.body || 'את תוכן ההודעה אפשר לקרוא ב-Moodle.')}</div>`)).join('') || '<p class="muted">אין הודעות בקורס הזה.</p>'}`;
}
function vMat() {
  return `<h2><small>מתעדכן מ-Moodle</small>חומרי לימוד</h2>${chips('mat')}${D.courses.filter((c) => filt.mat === 'all' || c.id === filt.mat).map((c) => `<div class="tl" style="--cc:${c.color}"><h3>${dot(c.id)}<a href="${esc(c.moodle)}" target="_blank" rel="noopener">${esc(c.name)}</a></h3><div class="m">${esc(c.lect)}</div>${c.mats.map((s) => `<details class="sec"><summary>${esc(s.s)} <span class="muted">&nbsp;(${s.i.length})</span></summary><ul>${s.i.map((it) => `<li><a href="${esc(it.u)}" target="_blank" rel="noopener">${esc(it.n)}</a> <span class="muted">${esc(it.k)}</span></li>`).join('')}</ul></details>`).join('')}</div>`).join('')}`;
}
function vExam() {
  const s = [...D.exams].sort((a, b) => a.when.localeCompare(b.when));
  return `<h2><small>מהידיעון</small>בחינות והרשמות</h2>${s.map((x) => { const past = P(x.when) < NOW; return item(x.c, x.kind, dateTime(x.when), `<span class="${x.reg ? 'ok' : 'urgent'}">${past ? 'התקיימה' : x.reg ? 'רשומה' : 'לא רשומה'}</span>`); }).join('')}
  <h2><small>סימון שלך</small>הכנה למבחנים</h2>${checklist('prep', seeds().prep)}
  <div class="note">הרישום לבחינות נבדק בידיעון ב-29/11 ואז היו כולן רשומות. הידיעון דורש כניסה עם קוד SMS, ולכן הוא מתעדכן רק כשמבקשים ממך קוד.</div><div class="note">ההרשמה למועד ב׳ נפתחת רק אחרי מועד א׳.</div>`;
}
const VIEWS = { home: vHome, tasks: vTasks, cal: vCal, plan: vPlan, msg: vMsg, mat: vMat, exam: vExam };
function render() {
  $('#view').innerHTML = VIEWS[tab]();
  $('#tabs').innerHTML = TABS.map(([k, l, i]) => `<button data-tab="${k}" aria-current="${tab === k}">${i}<span>${l}</span></button>`).join('');
  window.scrollTo(0, 0);
}
function rerenderKeepScroll() { const y = window.scrollY; $('#view').innerHTML = VIEWS[tab](); window.scrollTo(0, y); }

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button'); if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; render(); return; }
  if (t.dataset.f) { filt[t.dataset.f] = t.dataset.v; rerenderKeepScroll(); return; }
  if (t.dataset.cal) { const n = new Date(calYM.y, calYM.m + Number(t.dataset.cal), 1); calYM = { y: n.getFullYear(), m: n.getMonth() }; rerenderKeepScroll(); return; }
  if (t.dataset.day) { calSel = t.dataset.day; rerenderKeepScroll(); return; }
  if (t.dataset.add) { const inp = document.querySelector(`[data-in="${t.dataset.add}"]`); const v = inp.value.trim(); if (!v) return; const id = t.dataset.add; const items = listItems(id, defaultSeed(id)); items.push({ id: 'u' + Date.now(), title: v, done: false }); saveList(id, items); rerenderKeepScroll(); return; }
  if (t.dataset.del) { const id = t.dataset.del; saveList(id, listItems(id, defaultSeed(id)).filter((i) => i.id !== t.dataset.id)); rerenderKeepScroll(); return; }
  if (t.id === 'badd') { const a = $('#ba').value, b = $('#bb').value; if (!a || !b || toMin(b) <= toMin(a)) return; const busy = LS.get('busy', []); busy.push({ id: Date.now(), day: Number($('#bd').value), from: a, to: b }); LS.set('busy', busy); rerenderKeepScroll(); return; }
  if (t.dataset.bdel) { LS.set('busy', LS.get('busy', []).filter((x) => String(x.id) !== t.dataset.bdel)); rerenderKeepScroll(); return; }
  if (t.dataset.pdone) { const d = LS.get('plan-done', {}); d[t.dataset.pdone] = !d[t.dataset.pdone]; LS.set('plan-done', d); rerenderKeepScroll(); return; }
});
function defaultSeed(id) { const s = seeds(); if (id === 'subs') return s.subs; if (id === 'prep') return s.prep; if (id.startsWith('t-')) return taskSeed(id.slice(2)); return []; }
document.addEventListener('change', (ev) => {
  const c = ev.target.closest('input[data-cb]'); if (!c) return;
  const id = c.dataset.cb; saveList(id, listItems(id, defaultSeed(id)).map((i) => (i.id === c.dataset.id ? { ...i, done: c.checked } : i))); rerenderKeepScroll();
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.in) document.querySelector(`[data-add="${ev.target.dataset.in}"]`).click(); });

/* ---------- boot ---------- */
async function start(pass, remember) {
  D = await load(pass);
  if (remember) localStorage.setItem('lim.pass', pass); else sessionStorage.setItem('lim.pass', pass);
  $('#lock').hidden = true; $('#app').hidden = false;
  $('#upd').textContent = `עודכן ${dateLabel(D.updated)}, ${hm(P(D.updated))}`;
  $('#legend').innerHTML = D.courses.map((c) => tag(c.id)).join('');
  render();
}
$('#lockform').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#lockmsg').textContent = '';
  try { await start($('#pass').value, true); } catch (err) { $('#lockmsg').textContent = err.message === 'fetch' ? 'אין חיבור, נסי שוב' : 'הקוד לא נכון'; }
});
(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const saved = localStorage.getItem('lim.pass') || sessionStorage.getItem('lim.pass');
  if (saved) { try { await start(saved, !!localStorage.getItem('lim.pass')); return; } catch (e) { window.__err = String(e && e.stack || e); } }
  $('#lock').hidden = false;
})();
