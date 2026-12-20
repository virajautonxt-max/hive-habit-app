// js/ui/log.js — the Log tab: say-or-type box, confirm card, mood, chips.

import { esc, iconHTML, fmtDate } from '../util.js';
import {
  hiveDateStr, dayTypeFor, getMode, dayContextFromLogs, formatTime, minutesSinceMidnight,
  habitHoney, urgeCountToday, badHabitPenalty, scoringFor, addDaysStr, isDayEditable, logsSoFar,
  suggestIcon, applyDayType, parseTime,
} from '../logic.js';
import { tabPage, sayBoxHTML, honeyPillHTML, beeHTML, demoChipsHTML } from './components.js';
import * as ai from '../ai.js';
import { confirm as confirmSheet, prompt as promptSheet } from './sheet.js';

let pending = { ids: [], until: 0, summary: '', followups: [], proposals: [] };

function moodRow(ctx, D) {
  const S = ctx.S;
  return `<div class="card tight">
    <div class="ghead">${esc(S.howAreYou)}</div>
    <div class="moodrow" style="margin-top:8px">
      <button class="moodbtn" data-mood="low">${esc(S.low)}</button>
      <button class="moodbtn" data-mood="ok">${esc(S.ok)}</button>
      <button class="moodbtn" data-mood="good">${esc(S.good)}</button>
    </div>
    <button class="pill editbtn" style="margin-top:8px" data-edit-chips>${esc(S.editChips)}</button>
  </div>`;
}

function ruleLine(ctx, D) {
  const S = ctx.S;
  const dayType = dayTypeFor(ctx.state, D);
  const noPenalty = dayType !== 'normal';
  return ctx.state.badHabits.filter((b) => b.active !== false).map((b) => {
    const limit = b.daily_limit != null ? b.daily_limit : 1;
    const running = urgeCountToday(ctx.state.logs, D, b.id);
    const item = b.name.toLowerCase();
    const line = noPenalty
      ? S.ruleOverLimitNoPenalty(limit, item)
      : S.ruleOverLimit(limit, item, badHabitPenalty(b), b.urge_pause_minutes || 10);
    return `<div class="foot">${esc(line)}${running > 0 ? ` ${esc(S.ruleRunning(running))}` : ''}</div>`;
  }).join('');
}

function feedbackCard(ctx, D) {
  const S = ctx.S;
  if (ctx.state.seededDemo) {
    return `<div class="card" style="border:1.5px solid var(--honey)">
      <div class="row">${beeHTML(ctx, 'cheer', { size: 54 })}
        <div style="flex:1;min-width:0;max-width:200px;font-size:14px"><b>${esc(S.feedbackTitle)}</b><div class="mut" style="font-size:12px">+2 honey fills a cell · Health comb lights up.</div></div>
        <img src="art/honey-hex-coin.svg" style="width:32px;height:32px" alt="">
      </div></div>`;
  }
  const today = logsSoFar(ctx.state.logs, D, ctx.now()).filter((l) => l.honey_delta > 0);
  const last = today[today.length - 1];
  let n = 1;
  let dir = ctx.state.directions[0];
  if (last && last.direction_id) {
    const d = ctx.state.directions.find((x) => x.id === last.direction_id);
    if (d) { dir = d; n = last.honey_delta; }
  }
  return `<div class="card" style="border:1.5px solid var(--honey)">
    <div class="row">${beeHTML(ctx, 'cheer', { size: 54 })}
      <div style="flex:1;font-size:14px"><b>${esc(S.feedbackTitle)}</b><div class="mut" style="font-size:12px">${esc(S.feedbackSub(n, dir ? dir.name : ''))}</div></div>
      <img src="art/honey-hex-coin.svg" style="width:32px;height:32px" alt="">
    </div></div>`;
}

function demoConfirmCard(ctx) {
  return `<div class="card tight" style="background:#FFFDF6">
    <div class="ghead">${esc(ctx.S.parsedConfirm)} <span class="sum" style="color:var(--honey-d)">${esc(ctx.S.undo10s)}</span></div>
    <div class="sub" style="margin-top:6px;color:var(--ink)">🚶 Walk 20 min <span class="good">+2</span> · 💧 Water ×2 <span class="good">+2</span></div>
  </div>`;
}

function confirmCard(ctx) {
  const S = ctx.S;
  const hasProposals = pending.proposals && pending.proposals.length;
  if (!pending.summary && !pending.ids.length && !hasProposals) return '';
  const left = Math.max(0, Math.round((pending.until - Date.now()) / 1000));
  const followups = (pending.followups || []).map((f) => `<button class="chip" data-followup="${esc(f)}">${esc(f)}</button>`).join('');
  const proposals = (pending.proposals || []).map((p, i) => `<button class="chip warn" data-proposal="${i}">＋ ${esc(p.existing ? S.logExisting(p.name) : S.addAsHabit(p.name))}</button>`).join('');
  return `<div class="card tight" style="background:#FFFDF6">
    <div class="ghead">${esc(S.parsedConfirm)} <button class="sum link" style="color:var(--honey-d)" data-undo>${esc(S.undo10s)}${left ? ' ' + left : ''}</button></div>
    ${pending.summary ? `<div class="sub" style="margin-top:6px;color:var(--ink)">${esc(pending.summary)}</div>` : ''}
    ${followups ? `<div class="chips" style="margin-top:6px">${followups}</div>` : ''}
    ${proposals ? `<div class="chips" style="margin-top:6px">${proposals}</div>` : ''}
  </div>`;
}

export function render(ctx, root) {
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  ctx.today = D;
  const honey = ctx.act.todayHoney();
  const late = minutesSinceMidnight(now) < 240;
  const date = `${fmtDate(D)} · ${formatTime(minutesSinceMidnight(now))}${late ? ' · late' : ''}`;

  const chips = logChips(ctx, D);
  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    ${sayBoxHTML(ctx, { placeholder: '“walked 20 min, 2 waters”', id: 'log-say', addButton: true })}
    ${ctx.state.seededDemo ? demoConfirmCard(ctx) : confirmCard(ctx)}
    ${chips}
    ${moodRow(ctx, D)}
    ${ruleLine(ctx, D)}
    ${feedbackCard(ctx, D)}
  </div>`;
  root.innerHTML = tabPage(ctx, 'log', { date, title: S.sayItOrTapIt, honey }, body);
  bind(ctx, root, D);
  startUndoTicker(ctx, root);
}

function logChips(ctx, D) {
  if (ctx.state.seededDemo) return demoChipsHTML(ctx, 'log');
  const state = ctx.state;
  const mode = getMode(state, ctx.now(), dayContextFromLogs(state.logs, D));
  const slot = mode === 'morning' ? 'morning' : mode === 'evening' ? 'evening' : 'any';
  const counts = {};
  for (const l of state.logs) if (l.ref_id) counts[l.ref_id] = (counts[l.ref_id] || 0) + 1;
  const good = state.habits.filter((h) => h.active !== false && !h.archived_at)
    .sort((a, b) => ((b.pinned_to_log ? 1 : 0) - (a.pinned_to_log ? 1 : 0)) || ((counts[b.id] || 0) - (counts[a.id] || 0)))
    .slice(0, 4);
  const bad = state.badHabits.filter((b) => b.active !== false).slice(0, 2);
  const items = [...good, ...bad].slice(0, 5);
  return `<div class="chips">${items.map((h) => {
    const isBad = state.badHabits.some((b) => b.id === h.id);
    const honey = isBad ? null : habitHoney(h, h.default_amount);
    return `<button class="chip ${isBad ? 'warn' : ''}" data-chip="${esc(h.id)}" data-bad="${isBad ? '1' : '0'}">${iconHTML(h.icon)}${esc(h.name)}${honey != null ? ` <b>+${esc(honey)}</b>` : ''}<span class="chip-more" role="button" tabindex="0" data-chip-more="${esc(h.id)}" aria-label="${esc(ctx.S.ariaMenu)}">⋯</span></button>`;
  }).join('')}</div>`;
}

function bind(ctx, root, D) {
  const S = ctx.S;
  const box = root.querySelector('#log-say');
  const add = root.querySelector('[data-add="log-say"]');
  const submit = async () => {
    const text = box.value.trim();
    if (!text) return;
    const handled = await parseAndLog(ctx, text, D);
    if (handled) box.value = '';
    else { box.placeholder = S.nothingParsed; box.focus(); }
  };
  add?.addEventListener('click', submit);
  box?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });

  root.querySelectorAll('[data-mood]').forEach((b) => b.addEventListener('click', async () => {
    const mood = b.getAttribute('data-mood');
    ctx.act.logMood(mood);
    if (mood === 'low') {
      const makeRough = await confirmSheet({ title: S.roughDay, message: S.moodLowRough, okLabel: S.yes, cancelLabel: S.no });
      if (makeRough) ctx.act.forceDayType(D, 'rough', { source: 'manual', trigger_text: 'I feel low' });
    }
  }));
  root.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-chip');
    if (b.getAttribute('data-bad') === '1') {
      const bad = ctx.state.badHabits.find((x) => x.id === id);
      const over = urgeCountToday(ctx.state.logs, D, bad.id) + 1 > bad.daily_limit;
      if (over && dayTypeFor(ctx.state, D) === 'normal') {
        // open urge
        window.location.hash = '';
        urgeOpen(ctx, root, bad.id);
      } else {
        ctx.act.logBadHabit(id, { source: 'chip' });
      }
    } else {
      ctx.act.logHabit(id, { source: 'chip' });
    }
  }));
  root.querySelectorAll('[data-chip-more]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    chipMenu(ctx, root, b.getAttribute('data-chip-more'));
  }));
  root.querySelector('[data-edit-chips]')?.addEventListener('click', () => editChips(ctx, root));
  root.querySelector('[data-undo]')?.addEventListener('click', () => {
    ctx.state.logs = ctx.state.logs.filter((l) => !pending.ids.includes(l.id));
    pending = { ids: [], until: 0, summary: '', followups: [], proposals: [] };
    ctx.save(); ctx.refresh();
  });
  root.querySelectorAll('[data-followup]').forEach((b) => b.addEventListener('click', () => {
    // Follow-ups are clarifying questions, not log text — never resubmit them.
    const q = b.getAttribute('data-followup');
    box.placeholder = q;
    box.value = '';
    box.focus();
  }));
  root.querySelectorAll('[data-proposal]').forEach((b) => b.addEventListener('click', () => {
    const i = parseInt(b.getAttribute('data-proposal'), 10);
    const p = (pending.proposals || [])[i];
    if (p) applyProposal(ctx, root, p);
  }));
}

import { open as urgeOpen } from './urge.js';

async function parseAndLog(ctx, text, D) {
  const now = ctx.now();
  const before = new Set(ctx.state.logs.map((l) => l.id));
  const input = {
    text, language: ctx.state.settings.language || 'English', now: formatTime(minutesSinceMidnight(now)),
    mode: getMode(ctx.state, now, dayContextFromLogs(ctx.state.logs, D)),
    day_type: dayTypeFor(ctx.state, D), habits: ctx.state.habits, bad_habits: ctx.state.badHabits,
    tasks: ctx.state.tasks, date: D, yesterdayDate: addDaysStr(D, -1),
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

  if (res.mood) {
    ctx.act.logMood(res.mood, D);
    if (res.mood === 'low') {
      const makeRough = await confirmSheet({ title: ctx.S.roughDay, message: ctx.S.moodLowRough, okLabel: ctx.S.yes, cancelLabel: ctx.S.no });
      if (makeRough) ctx.act.forceDayType(D, 'rough', { source: 'manual', trigger_text: 'I feel low' });
    }
  }
  for (const t of res.tasks || []) ctx.act.addTask(t.title, t.bucket || 'later');

  if (res.dayTypeProposal) {
    const p = res.dayTypeProposal;
    const typeLabel = p.type === 'rough' ? ctx.S.roughDay : p.type === 'away' ? ctx.S.away : ctx.S.dayOff;
    const rangeLabel = p.from && p.to && p.to !== p.from ? `${p.from} – ${p.to}` : (p.from || D);
    const ok = await confirmSheet({ title: ctx.S.dayType, message: `${typeLabel} · ${rangeLabel}?`, okLabel: ctx.S.yes, cancelLabel: ctx.S.no });
    if (ok) {
      if (p.from && p.to && p.to !== p.from) ctx.act.setDayTypeRange(p.type, p.from, p.to, { source: 'planned' });
      else ctx.act.forceDayType(p.from || D, p.type, { source: 'planned' });
    }
  }

  const created = ctx.state.logs.filter((l) => !before.has(l.id));
  const proposals = res.proposals || [];
  const handled = created.length > 0 || proposals.length > 0 || (res.tasks || []).length > 0 || !!res.mood || !!res.dayTypeProposal || (res.followups || []).length > 0;

  if (created.length || proposals.length) {
    pending = {
      ids: created.map((l) => l.id), until: Date.now() + 10000,
      summary: created.map((l) => {
        let name = 'Note';
        if (l.ref_id) name = (ctx.state.habits.find((h) => h.id === l.ref_id) || ctx.state.badHabits.find((h) => h.id === l.ref_id) || {}).name || text;
        else if (l.type === 'wake_time') name = 'Woke up';
        else if (l.type === 'sleep_time') name = 'Bed';
        else if (l.type === 'mood') name = 'Mood';
        else if (l.type === 'note') name = l.source_text || 'Note';
        const amt = l.type === 'habit' && l.amount > 1 ? ` ×${l.amount}` : (l.type === 'habit' && ctx.state.habits.find((h) => h.id === l.ref_id)?.unit === 'minutes' ? ` ${l.amount} min` : '');
        const delta = l.honey_delta ? ` ${l.honey_delta > 0 ? '+' + l.honey_delta : l.honey_delta}` : '';
        return `${name}${amt}${delta}`;
      }).join(' · '),
      followups: res.followups || [],
      proposals,
    };
    ctx.save();
    ctx.refresh();
  }
  return handled;
}

function applyProposal(ctx, root, p) {
  const S = ctx.S;
  const date = p.date || ctx.today || hiveDateStr(ctx.now());
  if (p.existing) {
    // A stated unit that conflicted with an existing habit ("walked 5 km")
    // logs that habit at its default amount — never a misread number (§6.2).
    const habit = ctx.state.habits.find((h) => h.name.toLowerCase() === String(p.name).toLowerCase());
    const bad = ctx.state.badHabits.find((h) => h.name.toLowerCase() === String(p.name).toLowerCase());
    const item = habit || bad;
    if (item) {
      if (habit) ctx.act.logHabit(item.id, { amount: habit.default_amount, date, time: null, source: 'text' });
      else ctx.act.logBadHabit(item.id, { amount: 1, date, time: null, source: 'text' });
    } else {
      ctx.act.logNote(p.name, date);
    }
    pending.proposals = (pending.proposals || []).filter((x) => x !== p);
    ctx.save();
    ctx.refresh();
    return;
  }
  confirmSheet({ title: S.addAsHabit(p.name), message: S.chooseAnother, okLabel: S.addLabel, cancelLabel: S.keepAsNote }).then((ok) => {
    const ts = new Date().toISOString();
    if (ok) {
      const icon = suggestIcon(p.name);
      if (p.kind === 'bad_habit') {
        ctx.state.badHabits.push({
          id: 'bad_' + Date.now(), name: p.name, aliases: [], icon,
          direction_id: ctx.state.directions[0] ? ctx.state.directions[0].id : null,
          daily_limit: 1, penalty_honey: 1, urge_pause_minutes: 10, pinned_to_log: false,
          active: true, archived_at: null, created_at: ts, updated_at: ts,
        });
      } else {
        // Keep the typed amount/unit: accepting the proposal logs what the user
        // tried to enter instead of a bare "gym 45 min" habit (§5.7 / §8.6).
        const unit = p.isMinutes ? 'minutes' : (p.unit === 'glasses' ? 'glasses' : null);
        const amount = p.amount != null ? Math.max(1, Math.round(p.amount)) : 1;
        const habit = {
          id: 'habit_' + Date.now(), name: p.name, aliases: [], icon,
          direction_id: ctx.state.directions[0] ? ctx.state.directions[0].id : null,
          unit, default_amount: amount, step_amount: unit === 'minutes' ? 5 : 1,
          honey_per_unit: unit === 'minutes' ? 0.1 : null, honey_flat: unit === 'minutes' ? null : 1,
          daily_cap: null, weekdays: [], preferred_time: null, slot: 'any', pinned_to_log: false,
          active: true, archived_at: null, created_at: ts, updated_at: ts,
        };
        ctx.state.habits.push(habit);
        ctx.act.logHabit(habit.id, { amount, date, time: p.time || null, source: 'text' });
      }
    } else {
      ctx.act.logNote(p.name, date);
    }
    pending.proposals = (pending.proposals || []).filter((x) => x !== p);
    ctx.save();
    ctx.refresh();
  });
}

function startUndoTicker(ctx, root) {
  if (!pending.ids.length) return;
  const t = setInterval(() => {
    if (Date.now() >= pending.until) {
      pending = { ids: [], until: 0, summary: '', followups: [], proposals: [] };
      clearInterval(t);
      ctx.refresh();
    }
  }, 1000);
}

export function chipMenu(ctx, root, id) {
  const state = ctx.state;
  const habit = state.habits.find((h) => h.id === id);
  const bad = state.badHabits.find((h) => h.id === id);
  const item = habit || bad;
  const host = document.createElement('div');
  const amount = habit ? (habit.default_amount || 1) : 1;
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(item.name)}</span><button class="close" data-close>✕</button></div>
    ${habit ? `<div class="fieldrow"><label>${esc(ctx.S.name)}</label><input type="number" id="chip-amt" value="${amount}" min="1" max="999"></div>` : ''}
    ${bad ? `<div class="dayopt" data-urge><span class="dicon">⏱</span><span><span class="dname">I want a …</span><span class="ddesc">${esc(ctx.S.waitFirst(bad.urge_pause_minutes || 10))}</span></span></div>` : ''}
    <div class="dayopt" data-pin><span class="dicon">📌</span><span><span class="dname">${item.pinned_to_log ? 'Unpin from Log' : 'Pin to Log'}</span></span></div>
    <button class="btn big" style="margin-top:8px" data-log>${esc(ctx.S.done)}</button>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  host.querySelector('[data-pin]').addEventListener('click', () => { item.pinned_to_log = !item.pinned_to_log; ctx.save(); ctx.refresh(); });
  host.querySelector('[data-urge]')?.addEventListener('click', () => { urgeOpen(ctx, root, id); });
  host.querySelector('[data-log]').addEventListener('click', () => {
    const amt = habit ? parseInt(host.querySelector('#chip-amt')?.value || amount, 10) : 1;
    if (habit) ctx.act.logHabit(id, { amount: amt, source: 'chip' });
    else ctx.act.logBadHabit(id, { source: 'chip' });
  });
}

function editChips(ctx, root) {
  const state = ctx.state;
  const host = document.createElement('div');
  const rows = [...state.habits.filter((h) => h.active !== false), ...state.badHabits.filter((b) => b.active !== false)]
    .map((h) => `<div class="listrow"><span>${iconHTML(h.icon)}</span><span class="lr-name">${esc(h.name)}</span><button class="btn small" data-pin="${esc(h.id)}">${h.pinned_to_log ? 'Unpin' : 'Pin'}</button></div>`).join('');
  host.innerHTML = `<div class="scrim"></div><div class="sheet"><div class="sheeth"><span class="sh-title">${esc(ctx.S.editChips)}</span><button class="close" data-close>✕</button></div>${rows}</div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  host.querySelector('[data-close]').addEventListener('click', () => ctx.refresh());
  host.querySelector('.scrim').addEventListener('click', () => ctx.refresh());
  host.querySelectorAll('[data-pin]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-pin');
    const item = state.habits.find((h) => h.id === id) || state.badHabits.find((h) => h.id === id);
    if (item) { item.pinned_to_log = !item.pinned_to_log; ctx.save(); ctx.refresh(); }
  }));
}

// Shared ⋯ menu for a logged row on an editable day: change time, change amount
// (habits), delete (§5.1 / §6.4). Used by Buzz and the History day view.
export function openLogMenu(ctx, root, logId) {
  const l = ctx.state.logs.find((x) => x.id === logId);
  if (!l) return;
  const S = ctx.S;
  const habit = l.type === 'habit' ? ctx.state.habits.find((h) => h.id === l.ref_id) : null;
  const bad = l.type === 'bad_habit' ? ctx.state.badHabits.find((h) => h.id === l.ref_id) : null;
  const name = habit ? habit.name : bad ? bad.name : (l.type === 'wake_time' ? 'Woke up' : l.type === 'sleep_time' ? 'Bed' : 'Log');
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(name)}</span><button class="close" data-close>✕</button></div>
    ${(habit || bad) ? `<div class="dayopt" data-edit-time><span class="dicon">🕐</span><span><span class="dname">${esc(S.changeTime)}</span></span></div>` : ''}
    ${habit ? `<div class="dayopt" data-edit-amount><span class="dicon">✏️</span><span><span class="dname">Change amount</span></span></div>` : ''}
    <div class="dayopt" data-del><span class="dicon">🗑</span><span><span class="dname">Delete</span></span></div>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  host.querySelector('[data-edit-time]')?.addEventListener('click', async () => {
    const t = await promptSheet({ title: S.changeTime, label: 'Time', inputType: 'time', value: l.time || '', okLabel: S.saveChanges || 'Save' });
    if (t) { l.time = t; ctx.save(); }
    close();
    ctx.refresh();
  });
  host.querySelector('[data-edit-amount]')?.addEventListener('click', async () => {
    const amt = await promptSheet({ title: 'Change amount', label: habit.unit === 'minutes' ? 'Minutes' : 'Amount', inputType: 'number', value: String(l.amount != null ? l.amount : (habit.default_amount || 1)), okLabel: S.saveChanges || 'Save' });
    if (amt != null && amt !== '') {
      const n = Math.max(1, parseInt(amt, 10) || 1);
      l.amount = n;
      const dayType = dayTypeFor(ctx.state, l.date);
      const sc = scoringFor(ctx.state);
      const earned = ctx.state.logs.filter((x) => x.date === l.date && x.type === 'habit' && x.ref_id === l.ref_id && x.id !== l.id).reduce((s2, x) => s2 + (x.base_honey || 0), 0);
      const base = habitHoney(habit, n, earned);
      l.base_honey = base;
      l.honey_delta = applyDayType(base, dayType, sc);
      ctx.save();
    }
    close();
    ctx.refresh();
  });
  host.querySelector('[data-del]').addEventListener('click', async () => {
    const ok = await confirmSheet({ title: 'Delete', message: 'Delete this log?', okLabel: 'Delete', cancelLabel: S.no });
    if (ok) ctx.act.deleteLog(l.id);
    close();
  });
}
