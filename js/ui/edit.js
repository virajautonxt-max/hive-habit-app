// js/ui/edit.js — the edit sheet and icon picker (§5.15).

import { esc, iconHTML } from '../util.js';
import { suggestIcon, DIRECTION_COLOURS, parseTime, formatTime, hiveDateStr, EMOJI_KEYWORDS } from '../logic.js';
import { tabPage, honeyPillHTML } from './components.js';

const DEFAULT_RECENT = ['🚶', '💧', '💊', '🧘', '🧶', '📖', '📞', '🧹', '☕', '🥡', '📚', '🧴'];
const ALL_EMOJIS = [...new Set(Object.values(EMOJI_KEYWORDS))];

function searchEmoji(q) {
  if (!q) return ALL_EMOJIS;
  const query = q.toLowerCase();
  const matches = new Set();
  for (const [kw, emoji] of Object.entries(EMOJI_KEYWORDS)) {
    if (kw.includes(query)) matches.add(emoji);
  }
  return [...matches];
}

function itemOf(ctx, type, id) {
  const s = ctx.state;
  if (type === 'habit') return s.habits.find((x) => x.id === id);
  if (type === 'bad') return s.badHabits.find((x) => x.id === id);
  if (type === 'reward') return s.rewards.find((x) => x.id === id);
  if (type === 'direction') return s.directions.find((x) => x.id === id);
  if (type === 'goingout') return s.goingOut.find((x) => x.id === id);
  if (type === 'anchor') return s.anchors.find((x) => x.id === id);
  if (type === 'work') return s.workWindow;
  return null;
}

function blankOf(type) {
  const ts = new Date().toISOString();
  const blank = { kind: 'emoji', value: '', fallback_letter: '•' };
  if (type === 'habit') return { name: 'New habit', aliases: [], icon: blank, iconTouched: false, direction_id: null, unit: null, default_amount: 1, step_amount: 1, honey_per_unit: null, honey_flat: 1, daily_cap: null, weekdays: [], preferred_time: null, slot: 'any', pinned_to_log: false, active: true, created_at: ts, updated_at: ts };
  if (type === 'bad') return { name: 'New habit', aliases: [], icon: blank, iconTouched: false, direction_id: null, daily_limit: 1, penalty_honey: 1, urge_pause_minutes: 10, pinned_to_log: false, active: true, created_at: ts, updated_at: ts };
  if (type === 'reward') return { name: 'New treat', icon: blank, iconTouched: false, honey_price: 30, is_goal: false, active: true, created_at: ts, updated_at: ts };
  if (type === 'direction') return { name: 'New direction', icon: blank, iconTouched: false, weekly_target_honey: 15, active: true, created_at: ts, updated_at: ts };
  if (type === 'goingout') return { name: 'New item', icon: blank, iconTouched: false, order: 9, habit_id: null, created_at: ts, updated_at: ts };
  if (type === 'anchor') return { kind: 'wake', time: '08:00', weekdays: [1, 2, 3, 4, 5], label: null, icon: blank, iconTouched: false, direction_id: null, alarm: true, created_at: ts, updated_at: ts };
  if (type === 'work') return { start: '09:00', end: '17:00', weekdays: [1, 2, 3, 4, 5], direction_id: null };
  return null;
}

function field(label, inner) {
  return `<div class="fieldrow"><label>${esc(label)}</label><div class="val">${inner}</div></div>`;
}

function dirSelect(ctx, val) {
  return `<select id="f-direction">${ctx.state.directions.map((d) => `<option value="${esc(d.id)}" ${d.id === val ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>`;
}

function weekdaysSummary(val) {
  const days = new Set(val || []);
  if ([0, 1, 2, 3, 4, 5, 6].every((d) => days.has(d))) return 'Every day';
  if ([1, 2, 3, 4, 5].every((d) => days.has(d)) && ![0, 6].some((d) => days.has(d))) return 'Mon–Fri';
  if (!days.size) return 'No days';
  const labels = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => days.has(d)).map((d) => labels[d]).join(', ');
}

function weekdaysInput(val) {
  // Monday-first, matching the mockup (M T W T F S S). Active days are filled
  // amber; inactive ones stay outlined, and a text summary updates on each tap.
  // All seven sit on one 32px row so the seventh never wraps onto its own line.
  const order = [1, 2, 3, 4, 5, 6, 0];
  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const active = new Set(val || []);
  const summary = weekdaysSummary(val);
  return `<div class="wdrow" id="f-weekdays">${order.map((wd, i) => `<button class="wdday ${active.has(wd) ? 'on' : 'off'}" data-wd="${wd}">${labels[i]}</button>`).join('')}</div><div class="mut" id="wd-summary" style="font-size:12px;margin-top:4px">${esc(summary)}</div>`;
}

function iconPicker(ctx, item, onPick, parent) {
  const host = document.createElement('div');
  const recent = ctx.state.recentIcons && ctx.state.recentIcons.length ? ctx.state.recentIcons : DEFAULT_RECENT;
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(ctx.S.iconPicker)}</span><button class="close" data-close>✕</button></div>
    <div class="saybox" style="padding:6px 10px"><input class="field" id="emoji-search" placeholder="${esc(ctx.S.searchEmoji)}"><span class="add">🔍</span></div>
    <div class="ghead" style="margin-top:10px">${esc(ctx.S.recentIconsLabel)}</div>
    <div class="pickergrid" id="emoji-recent">${recent.map((e) => `<button class="e" data-emoji="${esc(e)}">${esc(e)}</button>`).join('')}</div>
    <div class="ghead" style="margin-top:10px">${esc(ctx.S.allEmoji)}</div>
    <div class="pickergrid" id="emoji-grid">${ALL_EMOJIS.map((e) => `<button class="e" data-emoji="${esc(e)}">${esc(e)}</button>`).join('')}</div>
    <div class="row" style="margin-top:8px;gap:8px"><button class="pill add" id="upload" style="flex:1;justify-content:center">🖼 ${esc(ctx.S.myImages)}</button></div>
    <input type="file" id="file" accept="image/*" style="display:none">
  </div>`;
  const mount = parent ? (parent.querySelector('.screen') || parent) : (document.querySelector('.screen') || document.getElementById('app'));
  mount.appendChild(host);
  host.querySelector('[data-close]').addEventListener('click', () => host.remove());
  host.querySelector('.scrim').addEventListener('click', () => host.remove());
  host.querySelectorAll('[data-emoji]').forEach((b) => b.addEventListener('click', () => {
    item.icon = { kind: 'emoji', value: b.getAttribute('data-emoji'), fallback_letter: (item.name[0] || '•').toUpperCase() };
    item.iconTouched = true;
    onPick();
    host.remove();
  }));
  host.querySelector('#emoji-search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    const set = new Set(q ? searchEmoji(q) : ALL_EMOJIS);
    host.querySelectorAll('#emoji-grid .e').forEach((b) => { b.style.display = set.has(b.getAttribute('data-emoji')) ? '' : 'none'; });
  });
  host.querySelector('#upload').addEventListener('click', () => host.querySelector('#file').click());
  host.querySelector('#file').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { item.icon = { kind: 'image', value: r.result, fallback_letter: (item.name[0] || '•').toUpperCase() }; item.iconTouched = true; onPick(); host.remove(); };
    r.readAsDataURL(f);
  });
}

function sheetFields(ctx, type, item) {
  const S = ctx.S;
  if (type === 'habit') {
    const unitOpts = [['', '—'], ['minutes', 'minutes'], ['glasses', 'glasses'], ['times', 'times']];
    const honey = item.honey_flat != null ? item.honey_flat : (item.honey_per_unit != null ? Math.round((item.honey_per_unit || 0) * (item.default_amount || 1)) : 1);
    return [
      field(S.name, `<input id="f-name" value="${esc(item.name)}">`),
      field(S.aliases, `<input id="f-aliases" value="${esc((item.aliases || []).join(', '))}">`),
      field(S.icon, `<span class="val-inline">${iconHTML(item.icon)} <button class="link" data-icon>${esc(S.change)}</button></span>`),
      field(S.direction, dirSelect(ctx, item.direction_id)),
      field(S.unit, `<select id="f-unit">${unitOpts.map(([v, l]) => `<option value="${v}" ${item.unit === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`),
      field(S.defaultStep, `<input type="number" id="f-default" value="${item.default_amount}" style="width:70px"><span class="mut">${item.unit === 'minutes' ? 'min' : '×'}</span> <span class="mut">· step</span> <input type="number" id="f-step" value="${item.step_amount}" style="width:70px"><span class="mut">${item.unit === 'minutes' ? 'min' : '×'}</span>`),
      field(S.honey, `<input type="number" id="f-honey" value="${honey}" style="width:80px"><span class="mut" style="font-size:12px">${item.unit === 'minutes' ? `per ${item.default_amount || 1} min` : 'per log'}</span>`),
      field(S.dailyCap, `<input type="number" id="f-cap" value="${item.daily_cap || ''}" style="width:80px"><span class="mut">${item.unit === 'minutes' ? 'logs' : 'times a day'}</span>`),
      field(S.weekdays, weekdaysInput(item.weekdays)),
      field(S.preferredTime, `<input type="time" id="f-time" value="${item.preferred_time || ''}">`),
      field(S.slot, `<select id="f-slot">${['morning', 'day', 'evening', 'any'].map((s) => `<option ${item.slot === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`),
      field(S.pinToLog, `<button class="pill ${item.pinned_to_log ? '' : 'add'}" id="f-pin" style="${item.pinned_to_log ? 'background:var(--honey);color:#4A3208;border:none;font-weight:700' : ''}">${item.pinned_to_log ? S.on : S.off}</button>`),
    ].join('');
  }
  if (type === 'bad') {
    return [
      field(S.name, `<input id="f-name" value="${esc(item.name)}">`),
      field(S.aliases, `<input id="f-aliases" value="${esc((item.aliases || []).join(', '))}">`),
      field(S.icon, `<span class="val-inline">${iconHTML(item.icon)} <button class="link" data-icon>${esc(S.change)}</button></span>`),
      field(S.direction, dirSelect(ctx, item.direction_id)),
      field('Limit per day', `<input type="number" id="f-limit" value="${item.daily_limit}">`),
      field('Penalty honey', `<input type="number" id="f-penalty" value="${item.penalty_honey}">`),
      field('Pause minutes', `<input type="number" id="f-pause" value="${item.urge_pause_minutes || 10}">`),
      field(S.pinToLog, `<button class="pill ${item.pinned_to_log ? '' : 'add'}" id="f-pin" style="${item.pinned_to_log ? 'background:var(--honey);color:#4A3208;border:none;font-weight:700' : ''}">${item.pinned_to_log ? S.on : S.off}</button>`),
    ].join('');
  }
  if (type === 'reward') {
    return [
      field(S.name, `<input id="f-name" value="${esc(item.name)}">`),
      field(S.icon, `<span class="val-inline">${iconHTML(item.icon)} <button class="link" data-icon>${esc(S.change)}</button></span>`),
      field('Price', `<input type="number" id="f-price" value="${item.honey_price}">`),
      field('Goal', `<button class="pill ${item.is_goal ? '' : 'add'}" id="f-goal" style="${item.is_goal ? 'background:var(--honey);color:#4A3208;border:none;font-weight:700' : ''}">${item.is_goal ? S.on : S.off}</button>`),
    ].join('');
  }
  if (type === 'direction') {
    return [
      field(S.name, `<input id="f-name" value="${esc(item.name)}">`),
      field(S.icon, `<span class="val-inline">${iconHTML(item.icon)} <button class="link" data-icon>${esc(S.change)}</button></span>`),
      field('Weekly target', `<input type="number" id="f-target" value="${item.weekly_target_honey}">`),
    ].join('');
  }
  if (type === 'goingout') {
    return [
      field(S.name, `<input id="f-name" value="${esc(item.name)}">`),
      field(S.icon, `<span class="val-inline">${iconHTML(item.icon)} <button class="link" data-icon>${esc(S.change)}</button></span>`),
      field('Linked habit', `<select id="f-habit"><option value="">—</option>${ctx.state.habits.map((h) => `<option value="${h.id}" ${h.id === item.habit_id ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select>`),
    ].join('');
  }
  if (type === 'anchor') {
    return [
      field('Kind', `<select id="f-kind">${['wake', 'leave', 'activity', 'bed'].map((k) => `<option ${item.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select>`),
      field('Time', `<input type="time" id="f-time" value="${item.time}">`),
      field(S.weekdays, weekdaysInput(item.weekdays)),
      field('Alarm', `<button class="pill ${item.alarm ? '' : 'add'}" id="f-alarm" style="${item.alarm ? 'background:var(--honey);color:#4A3208;border:none;font-weight:700' : ''}">${item.alarm ? S.on : S.off}</button>`),
      field(S.direction, dirSelect(ctx, item.direction_id)),
    ].join('');
  }
  if (type === 'work') {
    return [
      field('Start', `<input type="time" id="f-start" value="${item.start}">`),
      field('End', `<input type="time" id="f-end" value="${item.end}">`),
      field(S.weekdays, weekdaysInput(item.weekdays)),
      field(S.direction, dirSelect(ctx, item.direction_id)),
    ].join('');
  }
  return '';
}

export function open(ctx, root, type, id) {
  const existing = id ? itemOf(ctx, type, id) : null;
  // Work on a draft copy so ✕/scrim cancel discards every change; the live item
  // is only mutated on Save (§5.15).
  const item = existing
    ? { ...existing, aliases: [...(existing.aliases || [])], weekdays: [...(existing.weekdays || [])], icon: existing.icon ? { ...existing.icon } : existing.icon }
    : blankOf(type);
  const isNew = !existing;
  const title = type === 'habit' ? ctx.S.editHabit(item.name) : (existing ? `Edit ${type}` : `Add ${type}`);
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(title)}</span><button class="close" data-close>✕</button></div>
    ${sheetFields(ctx, type, item)}
    <div class="sheet-foot">
      <button class="btn big" data-save>${esc(ctx.S.saveChanges)}</button>
      <div class="row" style="margin-top:8px">${!isNew ? `<button class="btn ghost small" data-archive>${esc(ctx.S.archive)}</button>` : ''}<span class="foot" style="margin-left:auto">${esc(ctx.S.deleteOnlyNoLogs)}</span></div>
    </div>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);

  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  host.querySelector('[data-icon]')?.addEventListener('click', () => iconPicker(ctx, item, () => {
    host.querySelector('[data-icon]').innerHTML = `${iconHTML(item.icon)} ${esc(ctx.S.change)}`;
  }, root));
  host.querySelector('#f-pin')?.addEventListener('click', (e) => { item.pinned_to_log = !item.pinned_to_log; e.target.textContent = item.pinned_to_log ? ctx.S.on : ctx.S.off; });
  host.querySelector('#f-goal')?.addEventListener('click', (e) => { item.is_goal = !item.is_goal; e.target.textContent = item.is_goal ? ctx.S.on : ctx.S.off; });
  host.querySelector('#f-alarm')?.addEventListener('click', (e) => { item.alarm = !item.alarm; e.target.textContent = item.alarm ? ctx.S.on : ctx.S.off; });
  host.querySelectorAll('#f-weekdays button[data-wd]').forEach((b) => b.addEventListener('click', () => {
    const wd = parseInt(b.getAttribute('data-wd'), 10);
    const set = new Set(item.weekdays || []);
    if (set.has(wd)) set.delete(wd); else set.add(wd);
    item.weekdays = [...set];
    b.classList.toggle('on', set.has(wd));
    b.classList.toggle('off', !set.has(wd));
    const sum = host.querySelector('#wd-summary');
    if (sum) sum.textContent = weekdaysSummary(item.weekdays);
  }));
  host.querySelector('[data-save]').addEventListener('click', () => {
    save(ctx, type, item, isNew);
    host.remove();
  });
  host.querySelector('[data-archive]')?.addEventListener('click', () => {
    if (existing) existing.archived_at = new Date().toISOString();
    ctx.save(); ctx.refresh(); host.remove();
  });
}

function save(ctx, type, item, isNew) {
  const q = (id) => document.querySelector('#' + id);
  const read = (id) => q(id) ? q(id).value : null;
  if (read('f-name') != null) item.name = read('f-name');
  if (read('f-aliases') != null) item.aliases = read('f-aliases').split(',').map((s) => s.trim()).filter(Boolean);
  if (type === 'habit') {
    item.direction_id = read('f-direction');
    item.unit = read('f-unit') || null;
    item.default_amount = parseInt(read('f-default'), 10) || 1;
    item.step_amount = parseInt(read('f-step'), 10) || 1;
    const honey = parseInt(read('f-honey'), 10) || 0;
    if (item.unit === 'minutes') item.honey_per_unit = honey / (item.default_amount || 1);
    else { item.honey_flat = honey; item.honey_per_unit = null; }
    item.daily_cap = read('f-cap') ? (parseInt(read('f-cap'), 10) || null) : null;
    item.preferred_time = read('f-time') || null;
    item.slot = read('f-slot') || 'any';
  } else if (type === 'bad') {
    item.direction_id = read('f-direction');
    item.daily_limit = parseInt(read('f-limit'), 10) || 1;
    item.penalty_honey = parseInt(read('f-penalty'), 10) || 1;
    item.urge_pause_minutes = parseInt(read('f-pause'), 10) || 10;
  } else if (type === 'reward') {
    item.honey_price = parseInt(read('f-price'), 10) || 30;
  } else if (type === 'direction') {
    item.weekly_target_honey = parseInt(read('f-target'), 10) || 15;
  } else if (type === 'goingout') {
    item.habit_id = read('f-habit') || null;
  } else if (type === 'anchor') {
    item.kind = read('f-kind');
    item.time = read('f-time') || '08:00';
    item.direction_id = read('f-direction');
  } else if (type === 'work') {
    item.start = read('f-start') || '09:00';
    item.end = read('f-end') || '17:00';
    item.end_next_day = parseTime(item.end) <= parseTime(item.start);
    item.direction_id = read('f-direction');
  }
  if (isNew && !item.iconTouched) item.icon = suggestIcon(item.name);
  if (isNew) {
    const id = `${type}_${Date.now()}`;
    item.id = id;
    if (type === 'work') {
      item.created_at = item.created_at || new Date().toISOString();
      ctx.state.workWindow = item;
    } else {
      const arr = { habit: ctx.state.habits, bad: ctx.state.badHabits, reward: ctx.state.rewards, direction: ctx.state.directions, goingout: ctx.state.goingOut, anchor: ctx.state.anchors }[type];
      if (type === 'direction') {
        const i = ctx.state.directions.length;
        item.colour = DIRECTION_COLOURS[i % 4];
        item.order = i + 1;
      }
      arr.push(item);
    }
  } else {
    const live = itemOf(ctx, type, item.id);
    if (live) Object.assign(live, item);
  }
  if (item.icon && item.icon.value) {
    const rec = ctx.state.recentIcons || [];
    if (item.icon.kind === 'emoji' && !rec.includes(item.icon.value)) {
      ctx.state.recentIcons = [item.icon.value, ...rec].slice(0, 12);
    }
  }
  ctx.save();
  ctx.refresh();
}

export function render(ctx, root, opts = {}) {
  const type = opts.targetType || 'habit';
  const id = opts.targetId || (ctx.state.habits[0] && ctx.state.habits[0].id);
  const S = ctx.S;
  if (ctx.state.seededDemo) {
    renderDemo(ctx, root);
    return;
  }
  root.innerHTML = tabPage(ctx, 'buzz', { date: S.weeklyReviewTitle, title: 'Edit', honey: ctx.act.todayHoney() }, `<div class="sub">Editing your routine.</div>`);
  open(ctx, root, type, id);
}

// The mockup's edit sheet: plain text rows with divider lines, a green
// direction dot, Monday-first weekdays and the open icon picker. The sheet is
// capped at 560px so the Save/Archive area is below the fold like the mockup.
function renderDemo(ctx, root) {
  const S = ctx.S;
  const honey = ctx.act.todayHoney();
  root.innerHTML = `<div class="screen"><div class="top"><div class="tl"><div class="date">Settings · Your routine</div><div class="title">Edit habit</div></div><div class="tr">${honeyPillHTML(honey)}<button class="gear" data-act="settings" aria-label="${esc(S.gearLabel)}">⚙</button></div></div>
    <div class="body"><div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
      <button class="daychip">Normal day <span class="chev">▾</span></button>
      <div class="card tight"><div class="ghead">TODAY · SO FAR</div><div class="sub" style="margin-top:6px">Walk +2 · Medicine +1 · Water ×3 +3.</div></div>
    </div></div></div>`;

  const recent = ctx.state.recentIcons || ['🚶', '💧', '💊', '🧘', '🧶', '📖', '📞', '🧹', '☕', '🥡', '📚', '🧴'];
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">Edit habit · Walk</span><button class="close" data-close>✕</button></div>
    <div class="fieldrow"><label>${esc(S.name)}</label><span class="val">Walk <button class="link">${esc(S.change)}</button></span></div>
    <div class="fieldrow"><label>${esc(S.aliases)}</label><span class="val sub">walking, stroll <button class="link">${esc(S.change)}</button></span></div>
    <div class="fieldrow"><label>${esc(S.icon)}</label><span class="val">🚶 <button class="link">${esc(S.change)}</button></span></div>
    <div class="fieldrow"><label>${esc(S.direction)}</label><span class="val"><span style="width:10px;height:10px;border-radius:50%;background:var(--green);display:inline-block"></span> Health ▾</span></div>
    <div class="fieldrow"><label>${esc(S.unit)}</label><span class="val">minutes ▾</span></div>
    <div class="fieldrow"><label>${esc(S.defaultStep)}</label><span class="val">20 min (adjusts in 5-min steps)</span></div>
    <div class="fieldrow"><label>${esc(S.honey)}</label><span class="val">+2 per 20 min</span></div>
    <div class="fieldrow"><label>${esc(S.dailyCap)}</label><span class="val">3 times a day</span></div>
    <div class="fieldrow"><label>${esc(S.weekdays)}</label><span class="val"><span class="pill wd on">M</span><span class="pill wd on">T</span><span class="pill wd on">W</span><span class="pill wd on">T</span><span class="pill wd on">F</span><span class="pill wd off">S</span><span class="pill wd off">S</span></span></div>
    <div class="fieldrow"><label>${esc(S.preferredTime)}</label><span class="val">07:15 ▾</span></div>
    <div class="fieldrow"><label>${esc(S.slot)}</label><span class="val">Morning ▾</span></div>
    <div class="fieldrow"><label>${esc(S.pinToLog)}</label><span class="val" style="text-align:right"><span class="pill" style="background:var(--honey);color:#4A3208;border:none;font-weight:700;min-height:0;padding:5px 12px">${esc(S.on)}</span></span></div>
    <div class="card tight" style="margin-top:10px;border:1px dashed var(--honey-d)">
      <div class="ghead">${esc(S.iconPicker)}</div>
      <div class="saybox" style="margin-top:8px;padding:6px 10px"><input class="field" placeholder="${esc(S.searchEmoji)}"><span class="add">🔍</span></div>
      <div class="pickergrid">${recent.map((e, i) => `<button class="e ${i === 0 ? 'sel' : ''}" data-emoji="${esc(e)}">${esc(e)}</button>`).join('')}</div>
      <div class="row" style="margin-top:8px;gap:8px"><span class="pill add" style="flex:1;justify-content:center">🖼 ${esc(S.myImages)}</span></div>
    </div>
    <div class="sheet-foot">
      <button class="btn big" data-save>${esc(S.saveChanges)}</button>
      <div class="row" style="margin-top:8px"><button class="btn ghost small" data-archive>${esc(S.archive)}</button><span class="foot" style="margin-left:auto">${esc(S.deleteOnlyNoLogs)}</span></div>
    </div>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  host.querySelector('[data-close]').addEventListener('click', () => ctx.refresh());
  host.querySelector('.scrim').addEventListener('click', () => ctx.refresh());
}
