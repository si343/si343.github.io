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

/* ---------- colors, countdown, video ---------- */
const PAL = ['#FF3D81', '#7C4DFF', '#00B8D9', '#FF8A00', '#16C47F', '#F43F5E', '#3B82F6', '#E6B800', '#14B8A6', '#B04DFF'];
let D = null, S = null;
const tcolor = (t) => { const ids = D.tasks.map((x) => x.id || x.title).sort(); return PAL[ids.indexOf(t.id || t.title) % PAL.length]; };
const colorOfEv = (e) => (e.tid ? tcolor(D.tasks.find((t) => (t.id || t.title) === e.tid)) : course(e.c).color);
const two = (n) => String(n).padStart(2, '0');
function cd(due, opts = {}) {
  const big = opts.big ? ' big' : '';
  return `<div class="cd${big}" data-due="${esc(due)}" role="timer" aria-label="${esc(opts.label || 'זמן שנשאר')}"><div class="u"><b data-u="d">--</b><i>ימים</i></div><div class="u"><b data-u="h">--</b><i>שעות</i></div><div class="u"><b data-u="m">--</b><i>דקות</i></div><div class="u"><b data-u="s">--</b><i>שניות</i></div></div>`;
}
function tick() {
  const now = Date.now();
  document.querySelectorAll('.cd').forEach((el) => {
    const ms = P(el.dataset.due).getTime() - now;
    if (ms <= 0) { if (!el.classList.contains('over')) { el.classList.add('over'); el.innerHTML = '<div class="overmsg">המועד עבר</div>'; } return; }
    const s = Math.floor(ms / 1000), set = (u, v) => { const n = el.querySelector(`[data-u="${u}"]`); if (n && n.textContent !== v) n.textContent = v; };
    set('d', String(Math.floor(s / 86400))); set('h', two(Math.floor((s % 86400) / 3600))); set('m', two(Math.floor((s % 3600) / 60))); set('s', two(s % 60));
    el.classList.toggle('hot', ms < 86400000); el.classList.toggle('warm', ms >= 86400000 && ms < 3 * 86400000);
  });
  if (pomo.run || document.getElementById('pomo-time')) pomoRender();
}
setInterval(tick, 1000);
const videoUrl = (t) => t.video || `https://www.youtube.com/results?search_query=${encodeURIComponent(course(t.c).name + ' ' + t.title.replace(/מס׳|מס'|תרגיל בית|תרגיל/g, '').trim())}`;
const videoBtn = (t) => `<a class="vid" href="${esc(videoUrl(t))}" target="_blank" rel="noopener">🎬 ${t.video ? 'סרטון פתרון' : 'סרטוני הסבר לנושא'}</a>`;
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
  schol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9l10-5 10 5-10 5zM6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9v6"/></svg>',
  exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/></svg>',
};
const TABS = [['home', 'בית', ICONS.home, '#7C4DFF'], ['tasks', 'הגשות', ICONS.tasks, '#FF3D81'], ['cal', 'יומן', ICONS.cal, '#00B8D9'], ['schol', 'מלגות', ICONS.schol, '#E6B800'], ['plan', 'תוכנית', ICONS.plan, '#16C47F'], ['msg', 'הודעות', ICONS.msg, '#FF8A00'], ['mat', 'חומרים', ICONS.mat, '#3B82F6'], ['exam', 'בחינות', ICONS.exam, '#F43F5E']];
let tab = 'home';
const filt = { tasks: 'all', msg: 'all', mat: 'all' };
let calYM = { y: NOW.getFullYear(), m: NOW.getMonth() }, calSel = dayKey(NOW);

const item = (c, title, meta, side, href, extra, color) => `<div class="item" style="--cc:${color || course(c).color}"><div class="main"><div class="t">${href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(title)}</div><div class="m">${tag(c)}${meta ? ' · ' + esc(meta) : ''}</div>${extra || ''}</div>${side ? `<div class="side">${side}</div>` : ''}</div>`;
const chips = (key) => `<div class="chips" role="group" aria-label="סינון לפי קורס"><button class="chip" data-f="${key}" data-v="all" aria-pressed="${filt[key] === 'all'}">הכל</button>${D.courses.map((c) => `<button class="chip" data-f="${key}" data-v="${c.id}" aria-pressed="${filt[key] === c.id}">${dot(c.id)}${esc(c.name)}</button>`).join('')}</div>`;
const sortTasks = (a, b) => (a.done !== b.done ? (a.done ? 1 : -1) : a.done ? b.due.localeCompare(a.due) : a.due.localeCompare(b.due));
const openTasks = () => D.tasks.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due));
const taskSide = (t) => (t.done ? '<span class="ok">הוגש ✓</span>' : `<strong class="${daysUntil(t.due) <= 3 ? 'urgent' : ''}">${until(t.due)}</strong>`);
const taskCard = (t) => item(t.c, t.title, 'עד ' + dateTime(t.due), taskSide(t), t.url, noteOf(t) + (t.done ? '' : cd(t.due, { label: 'זמן להגשה: ' + t.title }) + `<div class="acts">${videoBtn(t)}</div>`), tcolor(t));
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

const greet = () => { const h = new Date().getHours(); return h < 5 ? 'לילה טוב 🌙' : h < 12 ? 'בוקר טוב ☀️' : h < 17 ? 'צהריים טובים 🌤️' : h < 21 ? 'ערב טוב 🌆' : 'לילה טוב 🌙'; };
function hero() {
  const o = openTasks()[0]; if (!o) return `<div class="hero" style="--cc:#16C47F"><div class="hk">${greet()}</div><div class="ht">אין הגשות פתוחות 🎉</div><div class="hs">זמן מעולה להתקדם או לנוח</div></div>`;
  const total = D.tasks.length, done = D.tasks.filter((t) => t.done).length, pct = total ? Math.round(done / total * 100) : 0;
  return `<div class="hero" style="--cc:${tcolor(o)}"><div class="hk">${greet()} · ההגשה הבאה</div><div class="ht">${esc(o.title)}</div><div class="hs">${tag(o.c)} · עד ${dateTime(o.due)}</div>${cd(o.due, { big: true, label: 'זמן להגשה הבאה' })}<div class="acts">${videoBtn(o)}</div><div class="prog"><div class="bar"><i style="width:${pct}%"></i></div><span>${done} מתוך ${total} הגשות הוגשו (${pct}%)</span></div></div>`;
}
function vHome() {
  const exams = D.exams.filter((x) => P(x.when) >= NOW).sort((a, b) => a.when.localeCompare(b.when)).slice(0, 4);
  const evs = D.events.filter((e) => P(e.e || e.s) >= NOW && e.k !== 'exam').sort((a, b) => a.s.localeCompare(b.s)).slice(0, 8);
  const msgs = [...D.messages].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  return `${hero()}<h2><small>מה פתוח</small>הגשות פתוחות</h2>${openTasks().map(taskCard).join('') || '<p class="muted">אין הגשות פתוחות.</p>'}
  <h2><small>הקרוב</small>השבוע הקרוב</h2>${evs.map((e) => item(e.c, e.t, e.e ? `${dateLabel(e.s)}, ${hm(P(e.s))} עד ${hm(P(e.e))}` : dateTime(e.s))).join('')}
  <h2><small>מהמרצים</small>הודעות אחרונות</h2>${msgs.map((m) => item(m.c, m.subj, `${m.from_}, ${dateLabel(m.date)}`, '', m.url)).join('')}
  <h2><small>בחינות</small>בחינות קרובות</h2>${exams.map((x) => item(x.c, x.kind, dateTime(x.when), '<span class="ok">רשומה</span>')).join('')}`;
}
function vTasks() {
  const sd = seeds();
  const shown = D.tasks.filter((t) => filt.tasks === 'all' || t.c === filt.tasks).sort(sortTasks);
  return `<h2><small>מתעדכן מ-Moodle</small>הגשות</h2>${chips('tasks')}${shown.map(taskCard).join('')}
  <div class="note">בקורס מכניקת זורמים מופיעות 6 מטלות עם תאריכי הגשה מאביב 2026. כנראה נשאר מהשנה שעברה, ולכן הן לא נספרות כאן.</div>
  <h2><small>סימון שלך</small>סימנתי שהגשתי</h2>${checklist('subs', sd.subs)}<p class="muted" style="font-size:13px">הסימון כאן שלך בלבד. הסטטוס האמיתי מתעדכן מ-Moodle בכל רענון.</p>
  <h2><small>משוואות דיפרנציאליות</small>תרגילי WebWork שסיימתי</h2>${checklist('webww', [])}<p class="muted" style="font-size:13px">מוסיפה כל תרגיל מחשב שסיימת ומסמנת. נשמר בטלפון שלך בלבד.</p>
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
  const by = {}; const dupDue = (e) => /^מועד הגשה/.test(e.t) && D.tasks.some((t) => t.c === e.c && t.due.slice(0, 10) === e.s.slice(0, 10));
  const allEv = [...D.events.filter((e) => !dupDue(e)), ...D.tasks.map((t) => ({ id: 'due-' + (t.id || t.title), s: t.due, c: t.c, t: '📌 הגשה: ' + t.title, k: 'due', tid: t.id || t.title, done: t.done }))];
  allEv.forEach((e) => { (by[e.s.slice(0, 10)] = by[e.s.slice(0, 10)] || []).push(e); });
  let cells = ''; for (let i = 0; i < first.getDay(); i++) cells += '<div></div>';
  for (let n = 1; n <= days; n++) {
    const k = `${calYM.y}-${pad(calYM.m + 1)}-${pad(n)}`, ev = by[k] || [];
    cells += `<button class="day ${k === dayKey(NOW) ? 'today' : ''}" data-day="${k}" aria-pressed="${calSel === k}"><span>${n}</span><span class="dots">${[...new Set(ev.map(colorOfEv))].slice(0, 4).map((col) => `<span class="dot" style="background:${col}"></span>`).join('')}</span></button>`.replace('class="day', ev.length ? `style="--dc:${colorOfEv(ev[0])}" class="day has` : 'class="day');
  }
  const list = (by[calSel] || []).sort((a, b) => a.s.localeCompare(b.s)), sd = P(calSel + 'T00:00');
  return `<h2><small>יומן</small>לוח שנה</h2><div class="cal-head"><button class="chip" data-cal="-1">חודש קודם</button><strong>${MONTHS[calYM.m]} ${calYM.y}</strong><button class="chip" data-cal="1">חודש הבא</button></div>
  <div class="grid">${['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map((w) => `<div class="wd">${w}</div>`).join('')}${cells}</div>
  <div class="sel">${wd(sd)} ${dm(sd)}</div>${list.length ? list.map((e) => e.k === 'due' ? item(e.c, e.t, `עד ${hm(P(e.s))}`, e.done ? '<span class="ok">הוגש ✓</span>' : '', '', e.done ? '' : cd(e.s), colorOfEv(e)) : item(e.c, e.t, e.e ? `${hm(P(e.s))} עד ${hm(P(e.e))}` : hm(P(e.s)) === '00:00' ? 'בחצות' : hm(P(e.s)), '', '', `<div class="n"><a href="${esc(gcal(e))}" target="_blank" rel="noopener">הוספה ליומן גוגל</a></div>`)).join('') : '<p class="muted">אין אירועים ביום הזה.</p>'}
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
  return `${pomoView()}<h2><small>שעות תפוסות</small>משמרות ועבודה</h2><p class="muted" style="font-size:14px">הוסיפי שעות קבועות בשבוע שבהן את לא פנויה, והתוכנית תתחשב בהן. הן נשמרות רק במכשיר הזה.</p>
  <div class="add" style="flex-wrap:wrap"><select id="bd" aria-label="יום">${DAYN.slice(0, 6).map((n, i) => `<option value="${i}">${n}</option>`).join('')}</select><input id="ba" type="time" value="16:00" aria-label="התחלה"><input id="bb" type="time" value="22:00" aria-label="סיום"><button class="chip" id="badd">הוספה</button></div>
  ${busy.map((x) => `<div class="row"><span>${DAYN[x.day]} ${x.from} עד ${x.to}</span><button class="chip" data-bdel="${x.id}">הסרה</button></div>`).join('') || '<p class="muted" style="font-size:14px">עוד לא הוספת שעות. התוכנית מניחה שהיום פנוי בין 9:00 ל-21:00, חוץ מזום שמופיע ביומן.</p>'}
  <h2><small>הצעה ל-10 הימים הקרובים</small>תוכנית לימוד</h2><div class="note">בלוקים של עד שעה וחצי בזמנים הפנויים, עד שלושה ביום, בלי שבת ובשישי עד 14:00. הקורס נבחר לפי הגשות קרובות ומבחנים. מערכת השעות המלאה מהידיעון עוד לא נכנסה, ולכן ייתכן שיחפפו שיעורים שלא מופיעים ביומן.</div>
  ${plan.map((p) => `<div class="sel">יום ${DAYN[p.day.getDay()]} ${dm(p.day)}</div>${p.blocks.map((b) => { const id = `${p.key}-${b.from}`; return `<div class="item" style="--cc:${course(b.c).color}"><div class="main"><div class="t" style="${done[id] ? 'text-decoration:line-through;opacity:.5' : ''}">${fmtMin(b.from)} עד ${fmtMin(b.to)}</div><div class="m">${tag(b.c)} · ${esc(b.hint)}</div></div><button class="chip" data-pdone="${id}" aria-pressed="${!!done[id]}">${done[id] ? 'בוצע' : 'סימון'}</button></div>`; }).join('')}`).join('')}`;
}
function vMsg() {
  const shown = D.messages.filter((m) => filt.msg === 'all' || m.c === filt.msg).sort((a, b) => b.date.localeCompare(a.date));
  return `<h2><small>${D.asof && D.asof.messages ? 'נכון ל-' + esc(D.asof.messages) + ', אם חסרה הודעה אפשר לבדוק ב-Moodle' : 'מתעדכן מ-Moodle'}</small>הודעות מהמרצים</h2>${chips('msg')}${shown.map((m) => item(m.c, m.subj, `${m.from_}, ${dateLabel(m.date)}`, '', m.url, `<div class="n ${m.body ? '' : 'muted'}">${esc(m.body || 'את תוכן ההודעה אפשר לקרוא ב-Moodle.')}</div>`)).join('') || '<p class="muted">אין הודעות בקורס הזה.</p>'}`;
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
/* ---------- scholarships ---------- */
const scState = (x) => {
  const o = x.opens ? P(x.opens).getTime() : null, c = x.closes ? P(x.closes).getTime() : null, n = Date.now();
  if (o && n < o) return 'soon';
  if (c && n > c) return 'closed';
  if (o && n >= o && (!c || n <= c)) return 'open';
  return x.status || 'check';
};
const isNew = (x) => x.opens && scState(x) === 'open' && Date.now() - P(x.opens).getTime() < 21 * 86400000;
function schOpenCount() {
  if (!S) return '';
  const o = S.items.filter((x) => scState(x) === 'open'), so = S.items.filter((x) => scState(x) === 'soon');
  if (o.length) return o.length === 1 ? 'מלגה חדשה נפתחה! ' + o[0].name : o.length + ' מלגות פתוחות להגשה';
  if (so.length) return 'מלגה נפתחת בקרוב: ' + so[0].name;
  return '';
}
const filt2 = { schol: 'all' };
function vSchol() {
  if (!S) return '<h2><small>מלגות</small>מלגות</h2><div class="note">לא הצלחתי לטעון את רשימת המלגות. נסי לרענן.</div>';
  const rank = { open: 0, soon: 1, always: 2, check: 3, closed: 4 };
  const items = S.items.map((x) => ({ ...x, st: scState(x) })).filter((x) => filt2.schol === 'all' || (filt2.schol === 'live' ? x.st === 'open' || x.st === 'soon' || x.st === 'always' : !x.volunteer)).sort((a, b) => rank[a.st] - rank[b.st]);
  const badge = (x) => x.st === 'open' ? (isNew(x) ? '<span class="badge fire">🔥 מלגה חדשה נפתחה!</span>' : '<span class="badge fire">🟢 פתוחה להגשה</span>') : x.st === 'soon' ? '<span class="badge soon">⏳ נפתחת בקרוב</span>' : x.st === 'closed' ? '<span class="badge closed">נסגרה</span>' : x.st === 'always' ? '<span class="badge always">✨ תמיד זמינה</span>' : '<span class="badge soon">👀 כדאי לבדוק</span>';
  const clock = (x) => x.st === 'soon' ? `<div class="cdl">נפתחת בעוד</div>${cd(x.opens, { big: true, label: 'זמן עד פתיחת ההרשמה' })}` : x.st === 'open' && x.closes ? `<div class="cdl">ההרשמה נסגרת בעוד</div>${cd(x.closes, { big: true, label: 'זמן עד סגירת ההרשמה' })}` : '';
  return `<h2><small>מלגות לתואר ראשון, הנדסה, ללא התנדבות</small>מלגות 🎓</h2>
  <div class="chips" role="group" aria-label="סינון">${[['all', 'הכל'], ['live', 'פתוחות ובקרוב'], ['nov', 'בלי התנדבות']].map(([v, l]) => `<button class="chip" data-f2="schol" data-v="${v}" aria-pressed="${filt2.schol === v}">${l}</button>`).join('')}</div>
  ${items.map((x) => `<div class="sch ${x.st}" style="--cc:${x.color || '#7C4DFF'}"><div class="sh">${badge(x)}<span class="semo">${x.emoji || '🎓'}</span></div><div class="sn">${esc(x.name)}</div><div class="sa">${esc(x.amount || '')}</div>${clock(x)}<ul class="sf"><li>${x.volunteer ? 'דורשת התנדבות' : '✅ בלי התנדבות'}</li>${x.window ? `<li>🗓️ ${esc(x.window)}</li>` : ''}<li>👩‍🎓 ${esc(x.who)}</li>${x.note ? `<li>💡 ${esc(x.note)}</li>` : ''}</ul><div class="acts"><a class="vid" href="${esc(x.url)}" target="_blank" rel="noopener">לעמוד הרשמי ←</a></div></div>`).join('')}
  <div class="note">בדקתי את הפרטים ב-${esc(S.checked)} מאתרים רשמיים. תאריכים יכולים להשתנות, אז לפני הגשה תמיד לוודא באתר המלגה. אין כאן ערבות לזכאות.</div>`;
}
/* ---------- focus timer ---------- */
const pomo = { left: 25 * 60, run: false, end: 0, mode: 'focus' };
const pomoRender = () => {
  if (pomo.run) { pomo.left = Math.max(0, Math.round((pomo.end - Date.now()) / 1000)); if (pomo.left === 0) pomoDone(); }
  const el = document.getElementById('pomo-time'); if (el) el.textContent = `${two(Math.floor(pomo.left / 60))}:${two(pomo.left % 60)}`;
};
function pomoDone() {
  pomo.run = false;
  if (pomo.mode === 'focus') { const d = LS.get('pomo', {}); const k = dayKey(new Date()); d[k] = (d[k] || 0) + 1; LS.set('pomo', d); pomo.mode = 'break'; pomo.left = 5 * 60; } else { pomo.mode = 'focus'; pomo.left = 25 * 60; }
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ }
  burst(window.innerWidth / 2, window.innerHeight / 3); if (tab === 'plan') rerenderKeepScroll();
}
const pomoView = () => { const n = LS.get('pomo', {})[dayKey(new Date())] || 0; return `<h2><small>ריכוז</small>טיימר למידה ⏱️</h2><div class="pomo ${pomo.mode}"><div class="pm">${pomo.mode === 'focus' ? 'זמן ריכוז' : 'הפסקה קטנה'}</div><div id="pomo-time">25:00</div><div class="acts"><button class="chip" data-pomo="toggle">${pomo.run ? 'עצירה' : 'התחלה'}</button><button class="chip" data-pomo="reset">איפוס</button></div><div class="muted" style="font-size:13px">25 דקות ריכוז, 5 דקות הפסקה. היום סיימת ${n} סבבים 🔥</div></div>`; };
/* ---------- confetti ---------- */
function burst(x, y) {
  const em = ['🎉', '✨', '💜', '🌟', '🎊', '💫'];
  for (let i = 0; i < 22; i++) {
    const e = document.createElement('span'); e.className = 'conf'; e.textContent = em[i % em.length];
    const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 140;
    e.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r - 60}px;font-size:${16 + Math.random() * 14}px`;
    document.body.appendChild(e); setTimeout(() => e.remove(), 1300);
  }
}
const VIEWS = { home: vHome, tasks: vTasks, cal: vCal, schol: vSchol, plan: vPlan, msg: vMsg, mat: vMat, exam: vExam };
function render() {
  $('#view').innerHTML = VIEWS[tab]();
  $('#tabs').innerHTML = TABS.map(([k, l, i, col]) => `<button data-tab="${k}" style="--tc:${col}" aria-current="${tab === k}"><em>${i}</em><span>${l}</span></button>`).join('');
  const cur = $('#tabs [aria-current=true]'); if (cur && cur.scrollIntoView) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
  window.scrollTo(0, 0); tick();
}
function rerenderKeepScroll() { const y = window.scrollY; $('#view').innerHTML = VIEWS[tab](); window.scrollTo(0, y); tick(); }

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button'); if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; render(); return; }
  if (t.dataset.f2) { filt2[t.dataset.f2] = t.dataset.v; rerenderKeepScroll(); return; }
  if (t.dataset.pomo) { if (t.dataset.pomo === 'toggle') { if (pomo.run) { pomo.run = false; } else { pomo.run = true; pomo.end = Date.now() + pomo.left * 1000; } } else { pomo.run = false; pomo.mode = 'focus'; pomo.left = 25 * 60; } rerenderKeepScroll(); return; }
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
  if (c.checked) { const r = c.getBoundingClientRect(); burst(r.left + r.width / 2, r.top); }
  const id = c.dataset.cb; saveList(id, listItems(id, defaultSeed(id)).map((i) => (i.id === c.dataset.id ? { ...i, done: c.checked } : i))); rerenderKeepScroll();
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.in) document.querySelector(`[data-add="${ev.target.dataset.in}"]`).click(); });

/* ---------- boot ---------- */
async function start(pass, remember) {
  D = await load(pass);
  S = null; try { const r2 = await fetch('schol.enc.json', { cache: 'no-cache' }); if (r2.ok) S = await decryptData(pass, await r2.json()); } catch (e) { S = null; }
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
