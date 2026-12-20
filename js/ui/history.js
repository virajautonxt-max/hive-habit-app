// js/ui/history.js — the History tab: month calendar and the day view (§5.13).

import { esc, iconHTML, fmtDate, monthName } from '../util.js';
import {
  hiveDateStr, monthKey, honeyOnDay, honeyForMonth, dayTypeFor, isDayEditable, addDaysStr,
  weekStartStr, honeyForWeek, toDateStr, parseDateStr, honeySoFar, blocksForDate, suggestIcon,
  scoringFor, applyDayType, formatTime, minutesSinceMidnight, getMode, dayContextFromLogs,
  urgeCountToday, parseTime, habitHoney,
} from '../logic.js';
import { newId } from '../store.js';
import { tabPage, sayBoxHTML, chipsHTML, demoChipsHTML } from './components.js';
import { confirm as confirmSheet } from './sheet.js';
import { openLogMenu, chipMenu } from './log.js';
import * as ai from '../ai.js';

let currentMonth = null;
let dayView = null;

export function openDay(d) { dayView = d; }

export function render(ctx, root) {
  if (dayView) { renderDay(ctx, root); return; }
  renderMonth(ctx, root);
}

function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push({ blank: true });
  for (let d = 1; d <= days; d += 1) cells.push({ d, date: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` });
  return { cells, offset };
}

function renderMonth(ctx, root) {
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  if (!currentMonth) currentMonth = monthKey(D);
  const [y, m] = currentMonth.split('-').map(Number);
  const title = monthName(currentMonth);
  const monthHoney = honeyForMonth(ctx.state.logs, currentMonth);
  const daysLogged = ctx.state.logs.filter((l) => l.date.startsWith(currentMonth)).map((l) => l.date).filter((v, i, a) => a.indexOf(v) === i).length;
  const avgHoney = daysLogged ? Math.round(monthHoney / daysLogged) : 0;

  const { cells } = monthGrid(y, m - 1);
  const cal = cells.map((c) => {
    if (c.blank) return `<span class="cal blank"></span>`;
    const honey = honeyOnDay(ctx.state.logs, c.date);
    const type = dayTypeFor(ctx.state, c.date);
    const dot = type === 'day_off' ? '🍃' : type === 'away' ? '🧳' : '';
    const isToday = c.date === D;
    const isFuture = c.date > D;
    const blocked = blocksForDate(ctx.state, c.date).length > 0;
    return `<button class="cal ${isToday ? 'today' : ''} ${isFuture ? 'dim' : ''} ${blocked ? 'blocked' : ''}" data-day="${c.date}"><span class="d">${c.d}</span><br><span class="h">${honey ? honey : '·'}</span>${dot ? `<span class="daydot">${dot}</span>` : ''}${blocked ? `<span class="blockdot" title="Blocked"></span>` : ''}</button>`;
  }).join('');

  // week totals grouped by Monday
  const weeks = {};
  for (const c of cells) {
    if (c.blank || !c.date) continue;
    const ws = weekStartStr(c.date);
    if (!weeks[ws]) weeks[ws] = [];
    weeks[ws].push(c.date);
  }
  const currentWeek = weekStartStr(D);
  const shortMonth = (ds) => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][parseInt(ds.slice(5, 7), 10) - 1];
  const weekRows = Object.keys(weeks).sort().filter((ws) => ws <= currentWeek).map((ws) => {
    const ds = weeks[ws];
    const total = ds.reduce((s, d) => s + honeyOnDay(ctx.state.logs, d), 0);
    const startDay = parseInt(ds[0].slice(8), 10);
    const endDay = parseInt(ds[ds.length - 1].slice(8), 10);
    return `<span>${shortMonth(ds[0])} ${startDay}–${endDay} · <span class="honey-num">${total}</span></span>`;
  }).join('');

  const todayShort = `${fmtDate(D).split(' ').slice(0, 2).join(' ')}`;
  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <div class="row" style="align-items:center"><button class="calnav" data-month="-1" aria-label="Previous month">‹</button><b class="month-title">${esc(title)} ${y}</b><button class="calnav" data-month="1" aria-label="Next month">›</button></div>
    <div class="sub">${esc(S.daysLogged(daysLogged, avgHoney))} · ${esc(S.dayLegend)}</div>
    <div class="card tight">
      <div class="calhead"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
      <div class="calgrid">${cal}</div>
    </div>
    <div class="card tight"><div class="ghead">${esc(S.weekTotals)}</div><div class="row" style="margin-top:7px;justify-content:space-between;font-size:13px">${weekRows}</div><div class="foot" style="margin-top:7px">${esc(S.monthSoFar(title, monthHoney))} · ${esc(todayShort)} is today.</div></div>
    <div class="foot">${esc(S.longView)}</div>
  </div>`;
  root.innerHTML = tabPage(ctx, 'history', { date: S.historyMonth, title: title, honey: monthHoney }, body);
  root.querySelectorAll('[data-month]').forEach((b) => b.addEventListener('click', () => {
    const d = new Date(y, m - 1 + parseInt(b.getAttribute('data-month'), 10), 1);
    currentMonth = toDateStr(d).slice(0, 7);
    ctx.refresh();
  }));
  root.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
    const d = b.getAttribute('data-day');
    if (d > D) blockSheet(ctx, root, d); // future dates open the block-time sheet (F1)
    else { dayView = d; ctx.refresh(); }
  }));
}

function renderDay(ctx, root) {
  const S = ctx.S;
  const now = ctx.now();
  const D = dayView;
  const editable = isDayEditable(D, now);
  const honey = honeyOnDay(ctx.state.logs, D);
  // Show every log type so the rows add up to the header honey (§5.13/acceptance 17),
  // ordered on the 04:00 day axis with untimed "earlier that day" rows last (§6.9).
  const dm = (t) => { const m = parseTime(t); return m < 240 ? m + 1440 : m; };
  const logs = ctx.state.logs.filter((l) => l.date === D).sort((a, b) => {
    const am = a.time ? dm(a.time) : 1e9;
    const bm = b.time ? dm(b.time) : 1e9;
    return am - bm;
  });
  const rows = logs.map((l) => {
    const h = ctx.state.habits.find((x) => x.id === l.ref_id) || ctx.state.badHabits.find((x) => x.id === l.ref_id);
    let icon = { kind: 'emoji', value: '✨' };
    let name = l.type;
    let amt = '';
    if (l.type === 'habit') { if (h) { icon = h.icon; name = h.name; amt = h.unit === 'minutes' ? ` ${l.amount} min` : (l.amount > 1 ? ` ×${l.amount}` : ''); } }
    else if (l.type === 'bad_habit') { if (h) { icon = h.icon; name = h.name; } }
    else if (l.type === 'wake_time') { icon = { kind: 'emoji', value: '☀️' }; name = 'Woke up'; }
    else if (l.type === 'sleep_time') { icon = { kind: 'emoji', value: '😴' }; name = 'Bed'; }
    else if (l.type === 'arrival') { icon = { kind: 'emoji', value: '🏢' }; name = 'Arrived'; }
    else if (l.type === 'leave') { icon = { kind: 'emoji', value: '🚪' }; name = 'Out the door'; }
    else if (l.type === 'urge_resisted') { icon = { kind: 'emoji', value: '💪' }; name = 'Paused an urge'; }
    else if (l.type === 'mood') { icon = { kind: 'emoji', value: l.source_text === 'low' ? '🌧' : l.source_text === 'good' ? '😊' : '🙂' }; name = 'Mood'; }
    else if (l.type === 'note') { icon = { kind: 'emoji', value: '📝' }; name = l.source_text || 'Note'; }
    else if (l.type === 'task_done') { icon = { kind: 'emoji', value: '✅' }; name = l.source_text || 'Task'; }
    else if (l.type === 'focus_session') { icon = { kind: 'emoji', value: '🧭' }; name = 'Focus'; }
    const delta = l.honey_delta || 0;
    const late = l.time && parseTime(l.time) < 240 && !['wake_time', 'leave', 'arrival'].includes(l.type);
    const subTime = late ? `${l.time} ${S.late}` : (l.time || 'earlier that day');
    return `<div class="listrow"><span>${iconHTML(icon)}</span><span class="lr-name">${esc(name)}${amt}<small class="lr-sub">${esc(subTime)}</small></span>${delta ? (delta > 0 ? `<span class="good">+${delta}</span>` : `<span class="bad">${delta}</span>`) : ''}${editable ? `<button class="more-bare" data-del="${esc(l.id)}" aria-label="${esc(S.ariaMenu)}">⋯</button>` : ''}</div>`;
  }).join('');

  const header = editable ? `<div class="row"><button class="link" data-back>‹ ${esc(monthName(monthKey(D)))}</button><span class="tag good" style="margin-left:auto">${esc(S.editable)}</span></div>` : `<div class="row"><button class="link" data-back>‹ ${esc(monthName(monthKey(D)))}</button><span class="tag mut" style="margin-left:auto">🔒</span></div>`;

  const goodChips = ctx.state.habits.filter((h) => h.active !== false && !h.archived_at).slice(0, 4)
    .map((h) => ({ id: h.id, icon: h.icon, name: h.name, honey: habitHoney(h, h.default_amount) }));
  const badChips = ctx.state.badHabits.filter((b) => b.active !== false).slice(0, 2)
    .map((b) => ({ id: b.id, icon: b.icon, name: b.name, warn: true, bad: true }));
  const chips = ctx.state.seededDemo
    ? demoChipsHTML(ctx, 'history')
    : chipsHTML(ctx, [...goodChips, ...badChips].slice(0, 5), { more: true });

  const wdName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(`${D}T12:00:00`).getDay()];
  const editableBox = editable
    ? `${sayBoxHTML(ctx, { placeholder: S.addToDay(wdName) + ' “walk 30 min”', id: 'day-say', addButton: true })}
       ${chips}
       <div class="foot">${esc(S.backdated)}</div>`
    : `<div class="card tight" style="opacity:.62"><div class="ghead">${esc(S.lockedTag(fmtDate(D).toUpperCase()))}</div><div class="sub" style="margin-top:6px">${esc(S.lockedLine)}</div></div>`;

  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    ${header}
    <div class="card tight"><div class="ghead">${esc(fmtDate(D).toUpperCase())} · ${honey} HONEY</div>${rows || `<div class="sub" style="margin-top:6px">No logs this day.</div>`}</div>
    ${editableBox}
  </div>`;
  root.innerHTML = tabPage(ctx, 'history', { date: S.historyDay, title: fmtDate(D), honey }, body);

  root.querySelector('[data-back]').addEventListener('click', () => { dayView = null; ctx.refresh(); });
  root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    openLogMenu(ctx, root, b.getAttribute('data-del'));
  }));
  root.querySelectorAll('[data-chip-more]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    chipMenu(ctx, root, b.getAttribute('data-chip-more'));
  }));
  root.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-chip');
    if (b.getAttribute('data-bad') === '1') {
      const bad = ctx.state.badHabits.find((x) => x.id === id);
      const over = urgeCountToday(ctx.state.logs, D, bad.id) + 1 > (bad.daily_limit != null ? bad.daily_limit : 1);
      if (over && dayTypeFor(ctx.state, D) === 'normal') { chipMenu(ctx, root, id); }
      else ctx.act.logBadHabit(id, { date: D, time: null, source: 'chip' });
    } else {
      ctx.act.logHabit(id, { date: D, time: null, source: 'chip' });
    }
  }));
  const box = root.querySelector('#day-say');
  const add = root.querySelector('[data-add="day-say"]');
  const submit = async () => {
    const text = box.value.trim();
    if (!text) return;
    // Route through the shared parse path (AI + local matcher) so multi-item and
    // Hinglish text logs every entry, backdated to this day (§5.13 / §8.6).
    const input = {
      text, language: ctx.state.settings.language || 'English', now: formatTime(minutesSinceMidnight(now)),
      mode: getMode(ctx.state, now, dayContextFromLogs(ctx.state.logs, D)),
      day_type: dayTypeFor(ctx.state, D), habits: ctx.state.habits, bad_habits: ctx.state.badHabits,
      tasks: ctx.state.tasks, date: D, yesterdayDate: D === hiveDateStr(now) ? addDaysStr(D, -1) : null,
    };
    const res = await ai.parseLog(input, ctx.state.settings);
    for (const e of res.entries) {
      const date = e.date || D;
      if (e.type === 'habit' && e.ref_id) ctx.act.logHabit(e.ref_id, { amount: e.amount, date, time: e.time || null, source: 'text' });
      else if (e.type === 'bad_habit' && e.ref_id) ctx.act.logBadHabit(e.ref_id, { amount: e.amount, date, time: e.time || null, source: 'text' });
      else if (e.type === 'wake_time') { if (e.time) ctx.act.logWake(e.time, date); else ctx.act.logNote(text, date); }
      else if (e.type === 'sleep_time') { if (e.time) ctx.act.logSleep(e.time, date); else ctx.act.logNote(text, date); }
      else if (e.type === 'mood') ctx.act.logMood(e.mood || res.mood || 'ok', date);
      else ctx.act.logNote(e.new_item_name || text, date);
    }
    for (const p of res.proposals || []) {
      if (p.existing) {
        const habit = ctx.state.habits.find((h) => h.name.toLowerCase() === String(p.name).toLowerCase());
        const bad = ctx.state.badHabits.find((h) => h.name.toLowerCase() === String(p.name).toLowerCase());
        if (habit) ctx.act.logHabit(habit.id, { amount: habit.default_amount, date: p.date || D, time: null, source: 'text' });
        else if (bad) ctx.act.logBadHabit(bad.id, { amount: 1, date: p.date || D, time: null, source: 'text' });
        else ctx.act.logNote(p.name, p.date || D);
      } else {
        ctx.act.logNote(p.name, p.date || D);
      }
    }
    box.value = '';
    ctx.refresh();
  };
  add?.addEventListener('click', submit);
  box?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
}

// ---------------------------------------------------------------- blocked time (F1)

function recomputeDayHoney(ctx, date) {
  const type = dayTypeFor(ctx.state, date);
  const sc = scoringFor(ctx.state);
  for (const l of ctx.state.logs) {
    if (l.date === date) l.honey_delta = applyDayType(l.base_honey != null ? l.base_honey : 0, type, sc);
  }
}

function setBlockDayType(ctx, date, type) {
  const ts = ctx.now().toISOString();
  const existing = ctx.state.dayStates.find((d) => d.date === date);
  if (existing) { existing.type = type; existing.source = 'block'; existing.updated_at = ts; }
  else ctx.state.dayStates.push({ id: newId('ds'), date, type, source: 'block', trigger_text: null, created_at: ts, updated_at: ts });
  recomputeDayHoney(ctx, date);
}

function clearBlockDayType(ctx, date, type) {
  const ds = ctx.state.dayStates.find((d) => d.date === date);
  if (ds && ds.source === 'block' && ds.type === type) {
    ds.type = 'normal';
    ds.source = 'manual';
    ds.updated_at = ctx.now().toISOString();
    recomputeDayHoney(ctx, date);
  }
}

// In-app sheet for blocking a future date or time range, with a label, icon and
// (for whole days) an optional day type. Editable and removable (F1).
function blockSheet(ctx, root, date) {
  const S = ctx.S;
  root.querySelectorAll('.block-sheet-host').forEach((h) => h.remove());
  const blocks = blocksForDate(ctx.state, date);

  let whole = true;
  let dayType = null;
  let emoji = '📅';

  const host = document.createElement('div');
  host.className = 'block-sheet-host';

  const existingRows = blocks.map((b) => {
    const range = b.from ? `${b.from}–${b.to}` : S.allDay;
    const typeLabel = b.day_type === 'away' ? S.away : b.day_type === 'day_off' ? S.dayOff : '';
    return `<div class="listrow"><span>${esc(b.icon && b.icon.value ? b.icon.value : '📅')}</span><span class="lr-name">${esc(b.label || 'Blocked')}<small class="lr-sub">${esc(range)}${typeLabel ? ` · ${esc(typeLabel)}` : ''}</small></span><button class="more-bare" data-block-del="${esc(b.id)}" aria-label="${esc(S.ariaClose)}">✕</button></div>`;
  }).join('');

  const presets = [['📅', 'appointment'], ['✈️', 'travel'], ['🎉', 'event'], ['💼', 'work'], ['🩺', 'medical'], ['🛒', 'errand']];

  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(fmtDate(date).toUpperCase())} · ${esc(S.blockTime)}</span><button class="close" data-close>✕</button></div>
    ${blocks.length ? `<div class="ghead">${esc(S.existingBlocks)}</div><div class="card tight" style="margin-top:6px;padding:0">${existingRows}</div>` : ''}
    <div class="ghead" style="margin-top:${blocks.length ? '12px' : '2px'}">${esc(S.newBlock)}</div>
    <div class="chips" style="margin-top:6px">
      <button class="chip pic ${whole ? 'sel' : ''}" data-block-mode="whole">${esc(S.allDay)}</button>
      <button class="chip pic ${whole ? '' : 'sel'}" data-block-mode="range">${esc(S.timeRange)}</button>
    </div>
    <div class="fieldrow" data-range-row style="${whole ? 'display:none' : ''}"><label>${esc(S.from)}</label><div class="val"><input type="time" id="blk-from" value="09:00"></div></div>
    <div class="fieldrow" data-range-row style="${whole ? 'display:none' : ''}"><label>${esc(S.to)}</label><div class="val"><input type="time" id="blk-to" value="12:00"></div></div>
    <div class="fieldrow"><label>${esc(S.name)}</label><div class="val"><input id="blk-label" placeholder="${esc(S.blockLabelHint)}"></div></div>
    <div class="fieldrow"><label>${esc(S.icon)}</label><div class="val" style="gap:5px">${presets.map(([e]) => `<button class="chip pic blk-emoji ${e === emoji ? 'sel' : ''}" data-blk-emoji="${e}" style="padding:6px 8px"><span class="e">${e}</span></button>`).join('')}<input id="blk-emoji" value="${emoji}" style="width:52px;text-align:center;padding:6px"></div></div>
    <div class="fieldrow" data-daytype-row style="${whole ? '' : 'display:none'}"><label>${esc(S.dayType)}</label><div class="val" style="gap:5px"><button class="chip pic blk-day ${dayType == null ? 'sel' : ''}" data-blk-day="">${esc(S.none)}</button><button class="chip pic blk-day ${dayType === 'day_off' ? 'sel' : ''}" data-blk-day="day_off">🍃 ${esc(S.dayOff)}</button><button class="chip pic blk-day ${dayType === 'away' ? 'sel' : ''}" data-blk-day="away">🧳 ${esc(S.away)}</button></div></div>
    <button class="btn big" style="margin-top:12px" data-block-add>${esc(S.addBlock)}</button>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);

  const close = () => ctx.refresh(); // re-render the calendar so new block dots show
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);

  host.querySelectorAll('[data-block-mode]').forEach((b) => b.addEventListener('click', () => {
    whole = b.getAttribute('data-block-mode') === 'whole';
    host.querySelectorAll('[data-block-mode]').forEach((x) => x.classList.toggle('sel', x.getAttribute('data-block-mode') === (whole ? 'whole' : 'range')));
    host.querySelectorAll('[data-range-row]').forEach((r) => { r.style.display = whole ? 'none' : ''; });
    host.querySelector('[data-daytype-row]').style.display = whole ? '' : 'none';
  }));

  let emojiTouched = false;
  host.querySelectorAll('[data-blk-emoji]').forEach((b) => b.addEventListener('click', () => {
    emoji = b.getAttribute('data-blk-emoji');
    emojiTouched = true;
    host.querySelectorAll('.blk-emoji').forEach((x) => x.classList.toggle('sel', x.getAttribute('data-blk-emoji') === emoji));
    host.querySelector('#blk-emoji').value = emoji;
  }));
  host.querySelector('#blk-emoji').addEventListener('input', (e) => { emoji = e.target.value.trim() || '📅'; emojiTouched = true; });
  host.querySelector('#blk-label').addEventListener('input', () => {
    if (emojiTouched) return; // never overwrite a manually chosen emoji
    const name = host.querySelector('#blk-label').value.trim();
    if (name) {
      const ic = suggestIcon(name);
      if (ic.value) { emoji = ic.value; host.querySelector('#blk-emoji').value = emoji; host.querySelectorAll('.blk-emoji').forEach((x) => x.classList.remove('sel')); }
    }
  });

  host.querySelectorAll('[data-blk-day]').forEach((b) => b.addEventListener('click', () => {
    dayType = b.getAttribute('data-blk-day') || null;
    host.querySelectorAll('.blk-day').forEach((x) => x.classList.toggle('sel', (x.getAttribute('data-blk-day') || '') === (dayType || '')));
  }));

  host.querySelector('[data-block-add]').addEventListener('click', () => {
    const label = host.querySelector('#blk-label').value.trim() || 'Blocked';
    let from = null;
    let to = null;
    if (!whole) {
      from = host.querySelector('#blk-from').value;
      to = host.querySelector('#blk-to').value;
      if (!from || !to) return;
      if (from >= to) { host.querySelector('#blk-to').focus(); return; }
    }
    const ts = ctx.now().toISOString();
    const block = {
      id: newId('block'), date, from, to, label,
      icon: { kind: 'emoji', value: emoji || '📅', fallback_letter: label[0].toUpperCase() },
      day_type: whole ? dayType : null, created_at: ts, updated_at: ts,
    };
    ctx.state.blocks = ctx.state.blocks || [];
    ctx.state.blocks.push(block);
    if (whole && dayType) setBlockDayType(ctx, date, dayType);
    ctx.save();
    blockSheet(ctx, root, date);
  });

  host.querySelectorAll('[data-block-del]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-block-del');
    const block = (ctx.state.blocks || []).find((x) => x.id === id);
    if (block) {
      if (block.day_type) clearBlockDayType(ctx, date, block.day_type);
      ctx.state.blocks = ctx.state.blocks.filter((x) => x.id !== id);
      ctx.save();
    }
    blockSheet(ctx, root, date);
  }));
}
