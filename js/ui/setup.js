// js/ui/setup.js — Setup step 1 (ideal day) and step 2 (accept/edit the draft).

import { esc, iconHTML, reducedMotion } from '../util.js';
import { suggestIcon, DIRECTION_COLOURS, hiveDateStr, addDaysStr, draftSetupLocal } from '../logic.js';
import { newId } from '../store.js';
import * as ai from '../ai.js';
import { honeyPillHTML } from './components.js';
import { prompt as promptSheet } from './sheet.js';

let drafting = false;

function saybox(ctx, typed) {
  // Full-width like the mockup, with the example text shown as a wrapping
  // editable field (contenteditable so it can break onto two lines).
  const has = typed && typed.trim();
  const text = has ? typed.trim() : '“walk in the morning, water, medicine on time, bed by 10:30…”';
  const color = has ? 'var(--ink)' : 'var(--mut)';
  return `<div class="saybox" style="width:100%;margin-top:6px;text-align:left">
    <button class="mic" data-mic="setup-input" aria-label="Speak">🎤</button>
    <div class="field" id="setup-input" role="textbox" contenteditable="true" style="color:${color}" aria-label="Tell me about your ideal day">${esc(text)}</div>
  </div>`;
}

const HINT_EMOJI = {
  'walk in the morning': '🚶',
  'medicine on time': '💊',
  'prayer or quiet time': '🧘',
  'bed by 10:30': '😴',
};

function demoDraft() {
  const ic = (v) => ({ kind: 'emoji', value: v, fallback_letter: '•' });
  return {
    directions: [
      { name: 'Health', icon: ic('💚'), weekly_target_honey: 15 },
      { name: 'Mind', icon: ic('🧠'), weekly_target_honey: 15 },
      { name: 'People', icon: ic('💛'), weekly_target_honey: 15 },
      { name: 'Home', icon: ic('🏡'), weekly_target_honey: 15 },
    ],
    anchors: [
      { kind: 'wake', time: '06:45', label: 'Wake' },
      { kind: 'leave', time: '07:45', label: 'Leave' },
      { kind: 'bed', time: '22:30', label: 'Bed' },
    ],
    workWindow: { start: '09:00', end: '17:00' },
    habits: [
      { name: 'Walk', icon: ic('🚶'), direction: 0, unit: 'minutes', default_amount: 20, honey_per_unit: 0.1, daily_cap: 3, weekdays: [1, 2, 3, 4, 5], preferred_time: '07:15', slot: 'morning' },
      { name: 'Water', icon: ic('💧'), direction: 0, unit: 'glasses', default_amount: 1, honey_flat: 1, daily_cap: 8, slot: 'any' },
      { name: 'Medicine', icon: ic('💊'), direction: 0, honey_flat: 1, daily_cap: 1, preferred_time: '08:00', slot: 'morning' },
      { name: 'Quiet time', icon: ic('🧘'), direction: 1, unit: 'minutes', default_amount: 10, honey_per_unit: 0.1, preferred_time: '16:00', slot: 'day' },
      { name: 'Knit', icon: ic('🧶'), direction: 3, unit: 'minutes', default_amount: 30, honey_flat: 1, slot: 'any' },
      { name: 'Read', icon: ic('📖'), direction: 1, honey_flat: 1, slot: 'evening' },
    ],
    badHabits: [
      { name: 'Snack', icon: ic('🍪'), direction: 0, daily_limit: 1, penalty_honey: 1 },
    ],
    goingOut: [
      { name: 'Keys', icon: ic('🔑') },
      { name: 'Phone', icon: ic('📱') },
      { name: 'Bag', icon: ic('🎒') },
      { name: 'Lunch', icon: ic('🍱') },
      { name: 'Bottle', icon: ic('🚰') },
    ],
    rewards: [
      { name: 'Coffee', icon: ic('☕'), honey_price: 30 },
      { name: 'Takeaway', icon: ic('🥡'), honey_price: 100 },
      { name: 'New book', icon: ic('📚'), honey_price: 300 },
    ],
    todos: [
      { title: 'book a haircut', icon: ic('📌') },
      { title: 'reply to email', icon: ic('📌') },
    ],
    nextThings: [
      { title: 'Walk', icon: ic('🚶'), time: '07:15', slot: 'morning' },
      { title: 'Medicine', icon: ic('💊'), time: '08:00', slot: 'morning' },
      { title: 'Water', icon: ic('💧'), time: null, slot: 'any' },
    ],
  };
}

export function render(ctx, root, step) {
  const S = ctx.S;
  const settings = ctx.state.settings || {};
  const hostNone = settings.ai_host === 'none';
  const reachable = ai.aiReachable(); // null until the probe resolves
  const noAI = hostNone || reachable === false;

  if (step === 'draft') {
    if (!ctx.state.setup.draft && ctx.state.seededDemo) ctx.state.setup.draft = demoDraft();
    if (ctx.state.setup.draft) {
      renderDraft(ctx, root);
      return;
    }
  }

  // Preserve what the user has already typed across re-renders.
  const prev = root.querySelector && root.querySelector('#setup-input');
  const typed = (prev ? (prev.textContent || '').trim() : '') || (ctx.state.setup._typed || '');
  ctx.state.setup._typed = typed;

  // Probe once on load so a phone without local AI flips to "Set up step by
  // step →" as soon as the (fast) refusal comes back, without wiping typed text.
  if (!hostNone && reachable === null) {
    ai.probeAi(settings).then((r) => {
      const btn = root.querySelector('[data-primary]');
      if (!btn) return;
      if (!r) {
        btn.textContent = S.setStepByStep;
        const foot = root.querySelector('[data-setup-footer]');
        if (foot) foot.textContent = S.noAiFooter;
      }
    });
  }

  const footer = hostNone ? S.noAiFooter : (settings.ai_host === 'pc' ? S.aiOnComputerFooter : S.aiOnPhoneFooter);
  const body = `
    <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:9px">
      <img class="beeimg" src="art/bee-hello.svg" style="width:104px;height:104px;margin-top:8px" alt="">
      <div class="h1">${esc(S.idealDayQuestion)}</div>
      <div class="sub">${esc(S.idealDaySub)}</div>
      ${saybox(ctx, typed)}
      <div class="foot" style="align-self:flex-start">${esc(S.speaking)} <b>${esc(S.english)} ▾</b></div>
      <div class="chips" style="justify-content:center;margin-top:4px">${S.hintChips.map((h) => `<button class="chip" data-hint="${esc(h)}">${HINT_EMOJI[h] ? HINT_EMOJI[h] + ' ' : ''}${esc(h)}</button>`).join('')}</div>
      <button class="foot" style="text-decoration:underline;color:var(--honey-d)" data-more>${esc(S.moreIdeas)}</button>
      <button class="btn big" style="width:100%;margin-top:8px" data-primary>${esc(noAI ? S.setStepByStep : S.draftMyDay)}</button>
    </div>`;
  root.innerHTML = `<div class="screen"><div class="top"><div class="tl"><div class="date">${esc(S.setupStep1of2)}</div><div class="title">${esc(S.yourHive)}</div></div><div class="tr"><button class="gear" data-act="settings" aria-label="${esc(S.gearLabel)}">⚙</button></div></div><div class="body nonav hasfooter">${body}</div><div class="stepper" data-setup-footer>${esc(footer)}</div></div>`;

  const setupInput = root.querySelector('#setup-input');
  if (setupInput) setupInput.addEventListener('input', () => { ctx.state.setup._typed = setupInput.textContent; });
  root.querySelectorAll('[data-hint]').forEach((b) => b.addEventListener('click', () => {
    const inp = root.querySelector('#setup-input');
    inp.textContent = b.getAttribute('data-hint');
    ctx.state.setup._typed = inp.textContent;
  }));
  root.querySelector('[data-more]').addEventListener('click', () => {
    const inp = root.querySelector('#setup-input');
    inp.textContent = (inp.textContent.trim() ? inp.textContent.trim() + ' · ' : '') + 'meditate, read, call a friend, tidy';
    inp.focus();
  });
  root.querySelector('[data-primary]').addEventListener('click', async () => {
    const inp = root.querySelector('#setup-input');
    const text = (inp.textContent || '').trim();
    ctx.state.setup._typed = text;
    const noAIAtClick = hostNone || ai.aiReachable() === false;
    if (noAIAtClick) {
      goLocalSetup(ctx, text);
      return;
    }
    if (drafting) return;
    drafting = true;
    const btn = root.querySelector('[data-primary]');
    btn.textContent = 'Drafting…';
    const res = await ai.draftSetup({ ideal_day_text: text || 'a calm, healthy day', language: 'English' }, settings);
    drafting = false;
    if (res.source === 'ai' && res.draft) {
      ctx.state.setup.draft = res.draft;
      ctx.state.setup.ideal_text = text;
      ctx.state.setup.step = 'draft';
      ctx.save();
      ctx.refresh();
    } else {
      goLocalSetup(ctx, text);
    }
  });
}

function goLocalSetup(ctx, text) {
  const t = (text || '').trim();
  if (t) {
    ctx.state.setup.draft = draftSetupLocal(t);
    ctx.state.setup.ideal_text = t;
    ctx.state.setup.step = 'draft';
    ctx.state.setup.mode = 'ideal';
    ctx.save();
    ctx.refresh();
    return;
  }
  ctx.state.setup.mode = 'guided';
  ctx.state.setup.step = 'guided';
  ctx.save();
  ctx.refresh();
}

// ---- step 2: the draft ----

function groupHTML(ctx, key, title, items, { summary, open, count, warn, arrow }) {
  const S = ctx.S;
  const shown = items.slice(0, 5);
  const more = items.length > 5 ? `<span class="pill add">${S.moreLabel(items.length - 5)}</span>` : '';
  const sumText = arrow != null ? arrow : (count != null ? `${count} · ${open ? '▾' : '▸'}` : (open ? '▾' : '▸'));
  const pills = shown.map((it, i) => warn
    ? `<button class="chip warn" data-item="${key}:${i}">${iconHTML(it.icon)}${esc(it.name)}</button>`
    : `<button class="pill" data-item="${key}:${i}">${iconHTML(it.icon)}${esc(it.name)}</button>`).join('');
  const add = warn ? '' : `<button class="pill add" data-add="${key}">${esc(S.addLabel)}</button>`;
  const inner = open
    ? `<div class="chips" style="margin-top:7px">${pills}${more}${add}</div>`
    : `<div class="sub" style="font-size:13px;color:var(--ink);margin-top:6px">${esc(summary)}</div>`;
  return `<div class="card tight"><button class="ghead" data-toggle="${key}" style="width:100%;background:none;border:none;padding:0;text-align:left">${esc(title)} <span class="sum">${sumText}</span></button>${inner}</div>`;
}

export function applyDraft(c, draft) {
  const now = c.now();
  const ts = `${now.toISOString()}`;
  const dirs = (draft.directions || []).slice(0, 4).map((d, i) => ({
    id: newId('dir'), name: d.name, icon: d.icon, colour: DIRECTION_COLOURS[i] || '#57B35E',
    order: i + 1, weekly_target_honey: d.weekly_target_honey || 15, active: true, created_at: ts, updated_at: ts,
  }));
  const dirId = (i) => dirs[Math.min(3, Math.max(0, i || 0))] && dirs[Math.min(3, Math.max(0, i || 0))].id;
  const habits = (draft.habits || []).map((h) => ({
    id: newId('habit'), name: h.name, aliases: [], icon: h.icon || suggestIcon(h.name),
    direction_id: dirId(h.direction_index), unit: h.unit || null, default_amount: h.default_amount != null ? h.default_amount : 1,
    step_amount: h.unit === 'minutes' ? 5 : 1, honey_per_unit: h.honey_per_unit != null ? h.honey_per_unit : null,
    honey_flat: (h.honey_per_unit == null && h.honey_flat == null) ? 1 : h.honey_flat, daily_cap: h.daily_cap || null,
    weekdays: h.weekdays || [], preferred_time: h.preferred_time || null, slot: h.slot || 'any',
    pinned_to_log: false, active: true, archived_at: null, created_at: ts, updated_at: ts,
  }));
  const badHabits = (draft.badHabits || []).map((h) => ({
    id: newId('bad'), name: h.name, aliases: [], icon: h.icon || suggestIcon(h.name), direction_id: dirId(h.direction_index),
    daily_limit: h.daily_limit || 1, penalty_honey: h.penalty_honey != null ? h.penalty_honey : 1,
    urge_pause_minutes: 10, pinned_to_log: false, active: true, archived_at: null, created_at: ts, updated_at: ts,
  }));
  const anchorEmoji = { wake: '☀️', bed: '😴', leave: '🚪', activity: '🧭' };
  const anchors = (draft.anchors || []).map((a) => ({
    id: newId('anchor'), kind: a.kind, time: a.time, weekdays: a.weekdays && a.weekdays.length ? a.weekdays : [0, 1, 2, 3, 4, 5, 6],
    label: a.label || null, icon: { kind: 'emoji', value: anchorEmoji[a.kind] || '🧭', fallback_letter: (a.kind || 'A')[0].toUpperCase() },
    direction_id: dirId(0), alarm: true, created_at: ts, updated_at: ts,
  }));
  const workWindow = draft.workWindow ? { id: newId('ww'), start: draft.workWindow.start, end: draft.workWindow.end, weekdays: draft.workWindow.weekdays || [1, 2, 3, 4, 5], direction_id: dirId(0), created_at: ts, updated_at: ts } : null;
  const goingOut = (draft.goingOut || []).map((g, i) => ({ id: newId('go'), name: g.name, icon: g.icon || suggestIcon(g.name), order: i + 1, habit_id: null, created_at: ts, updated_at: ts }));
  const rewards = (draft.rewards || []).map((r) => ({ id: newId('reward'), name: r.name, icon: r.icon || suggestIcon(r.name), honey_price: r.honey_price || 30, is_goal: false, active: true, created_at: ts, updated_at: ts }));
  const tasks = (draft.todos || []).map((t, i) => ({ id: newId('task'), title: t.title, icon: t.icon || { kind: 'emoji', value: '📌', fallback_letter: 'P' }, bucket: 'later', order: i, done_at: null, created_at: ts, updated_at: ts }));

  c.state.directions = dirs;
  c.state.habits = habits;
  c.state.badHabits = badHabits;
  c.state.anchors = anchors;
  c.state.workWindow = workWindow;
  c.state.goingOut = goingOut;
  c.state.rewards = rewards;
  c.state.tasks = tasks;
  c.state.redemptions = [];
  c.state.logs = [];

  const tomorrowStr = addDaysStr(hiveDateStr(now), 1);
  const tomorrow = (draft.nextThings || []).map((n) => {
    const match = habits.find((h) => h.name.toLowerCase() === n.title.toLowerCase());
    return {
      id: newId('plan'), date: tomorrowStr, title: n.title, icon: n.icon || suggestIcon(n.title),
      time: n.time, slot: n.slot || 'any', ref_id: match ? match.id : null, kind: match ? 'habit' : 'suggestion',
      status: 'planned', created_by: 'ai', accepted: true, auto_accepted: false, optional: !match,
      created_at: ts, updated_at: ts,
    };
  });
  c.state.plans = tomorrow;
  if (draft.dayOffTomorrow) {
    const existing = (c.state.dayStates || []).find((ds) => ds.date === tomorrowStr);
    if (existing) { existing.type = 'day_off'; existing.source = 'planned'; existing.updated_at = ts; }
    else c.state.dayStates.push({ id: newId('ds'), date: tomorrowStr, type: 'day_off', source: 'planned', trigger_text: c.state.setup.ideal_text || null, created_at: ts, updated_at: ts });
  }
  c.state.setup.complete = true;
  c.state.setup.step = 'ideal';
}

function renderDraft(ctx, root) {
  const S = ctx.S;
  const d = ctx.state.setup.draft;
  const open = ctx.state.setup.openGroups || { directions: true, bad: true };
  const times = [...(d.anchors || []).map((a) => ({ icon: a.kind === 'wake' ? '☀' : a.kind === 'bed' ? '😴' : a.kind === 'leave' ? '🚪' : '🧭', name: a.time })), ...(d.workWindow ? [{ icon: '💼', name: `${d.workWindow.start}–${d.workWindow.end}` }] : [])];

  // Directions pills use the four palette dots, not emoji, like the mockup.
  const dirPills = d.directions.map((x, i) => `<button class="pill" data-item="directions:${i}"><span style="width:9px;height:9px;border-radius:50%;background:${esc(DIRECTION_COLOURS[i] || '#57B35E')};display:inline-block"></span> ${esc(x.name)}</button>`).join('');
  const dirSummary = d.directions.map((x) => x.name).join(' · ');
  const dirGroup = open.directions
    ? `<div class="card tight"><button class="ghead" data-toggle="directions" style="width:100%;background:none;border:none;padding:0;text-align:left">${esc(S.directions)} <span class="sum">▾</span></button><div class="chips" style="margin-top:7px">${dirPills}<button class="pill add" data-add="directions">${esc(S.addLabel)}</button></div></div>`
    : `<div class="card tight"><button class="ghead" data-toggle="directions" style="width:100%;background:none;border:none;padding:0;text-align:left">${esc(S.directions)} <span class="sum">▸</span></button><div class="sub" style="font-size:13px;color:var(--ink);margin-top:6px">${esc(dirSummary)}</div></div>`;

  const groups = [
    dirGroup,
    groupHTML(ctx, 'times', S.times, times.map((x) => ({ icon: { kind: 'emoji', value: x.icon }, name: x.name })), { open: open.times, count: times.length, summary: times.map((x) => `${x.icon} ${x.name}`).join(' · ') }),
    groupHTML(ctx, 'habits', S.goodHabits, d.habits.map((x) => ({ icon: x.icon, name: x.name.toLowerCase() })), { open: open.habits, count: d.habits.length, summary: d.habits.map((x) => `${x.icon.value} ${x.name.toLowerCase()}`).join(' · ') }),
    groupHTML(ctx, 'bad', S.easeOff, d.badHabits.map((x) => ({ icon: x.icon, name: `${x.name} · ${x.daily_limit} a day · −${x.penalty_honey}` })), { open: open.bad, arrow: '▸', warn: true, summary: d.badHabits.map((x) => `${x.name.toLowerCase()}`).join(' · ') || 'none' }),
    groupHTML(ctx, 'goingout', S.goingOut, d.goingOut.map((x) => ({ icon: x.icon, name: x.name.toLowerCase() })), { open: open.goingout, count: d.goingOut.length, summary: d.goingOut.map((x) => `${x.icon.value} ${x.name.toLowerCase()}`).join(' · ') }),
    groupHTML(ctx, 'treats', S.treats, d.rewards.map((x) => ({ icon: x.icon, name: `${x.name.toLowerCase()} ${x.honey_price}` })), { open: open.treats, summary: d.rewards.map((x) => `${x.icon.value} ${x.name.toLowerCase()} ${x.honey_price}`).join(' · ') }),
    groupHTML(ctx, 'todos', S.todos, d.todos.map((x) => ({ icon: x.icon, name: x.title.toLowerCase() })), { open: open.todos, summary: d.todos.map((x) => `${x.icon.value} ${x.title.toLowerCase()}`).join(' · ') || 'none' }),
  ];
  const next = (d.nextThings || []).slice(0, 3).map((n) => `${n.icon.value} ${n.title.toLowerCase()}${n.time ? ' ' + n.time : ''}`).join(' · ');
  const nextLine = next ? `<div class="sub" style="color:var(--ink)">${esc(S.tomorrowStarts)} ${esc(next)}.</div>` : '';
  root.innerHTML = `<div class="screen"><div class="top"><div class="tl"><div class="date">${esc(S.setupStep2of2)}</div><div class="title">${esc(S.heardTitle)}</div></div><div class="tr">${honeyPillHTML(0)}</div></div>
    <div class="body nonav">
      <div class="sub">${esc(S.heardSub)}</div>
      ${groups.join('')}
      ${nextLine}
      <button class="btn big" data-accept>${esc(S.looksGood)}</button>
      <button class="foot" style="text-align:center;text-decoration:underline" data-change-later>${esc(S.changeLater)}</button>
    </div></div>`;

  root.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => {
    const k = b.getAttribute('data-toggle');
    ctx.state.setup.openGroups = ctx.state.setup.openGroups || { directions: true, bad: true };
    ctx.state.setup.openGroups[k] = !ctx.state.setup.openGroups[k];
    ctx.save();
    renderDraft(ctx, root);
  }));
  root.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', async () => {
    const key = b.getAttribute('data-add');
    const name = await promptSheet({ title: ctx.S.myOwn, label: ctx.S.name, okLabel: ctx.S.addLabel });
    if (!name) return;
    if (key === 'directions') d.directions.push({ name, icon: suggestIcon(name), weekly_target_honey: 15 });
    else if (key === 'habits') d.habits.push({ name, icon: suggestIcon(name), direction: 0, unit: null, default_amount: 1, honey_flat: 1, daily_cap: null, weekdays: [], preferred_time: null, slot: 'any' });
    else if (key === 'bad') d.badHabits.push({ name, icon: suggestIcon(name), direction: 0, daily_limit: 1, penalty_honey: 1 });
    else if (key === 'goingout') d.goingOut.push({ name, icon: suggestIcon(name) });
    else if (key === 'treats') d.rewards.push({ name, icon: suggestIcon(name), honey_price: 30 });
    else if (key === 'todos') d.todos.push({ title: name, icon: suggestIcon(name) });
    ctx.save();
    renderDraft(ctx, root);
  }));
  root.querySelector('[data-accept]').addEventListener('click', () => {
    applyDraft(ctx, d);
    ctx.save();
    ctx.refresh();
  });
  root.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => {
    const [key, idxStr] = b.getAttribute('data-item').split(':');
    const i = parseInt(idxStr, 10);
    editDraftItem(ctx, root, key, i, d);
  }));
}

async function editDraftItem(ctx, root, key, i, d) {
  const S = ctx.S;
  if (key === 'times') {
    const anchors = d.anchors || [];
    if (i < anchors.length) {
      const a = anchors[i];
      const label = a.kind === 'wake' ? 'Wake' : a.kind === 'bed' ? 'Bed' : a.kind === 'leave' ? 'Leave' : 'Time';
      timeSheet(ctx, root, label, a.time, (v) => { a.time = v; ctx.save(); renderDraft(ctx, root); });
    } else if (d.workWindow) {
      workSheet(ctx, root, d.workWindow, (s, e) => { d.workWindow.start = s; d.workWindow.end = e; ctx.save(); renderDraft(ctx, root); });
    }
    return;
  }
  const list = {
    directions: d.directions, habits: d.habits, bad: d.badHabits, goingout: d.goingOut,
    treats: d.rewards, todos: d.todos,
  }[key];
  const item = list && list[i];
  if (!item) return;
  const current = key === 'todos' ? item.title : item.name;
  const next = await promptSheet({ title: S.name, value: current, okLabel: S.saveChanges || 'Save' });
  if (next == null || !next.trim()) return;
  if (key === 'todos') item.title = next.trim();
  else { item.name = next.trim(); item.icon = suggestIcon(item.name); }
  ctx.save();
  renderDraft(ctx, root);
}

function timeSheet(ctx, root, label, initial, onSave) {
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(label)}</span><button class="close" data-close>✕</button></div>
    <input type="time" id="ts-time" value="${esc(initial || '08:00')}" style="font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;width:100%">
    <button class="btn big" style="margin-top:10px" data-save>${esc(ctx.S.saveChanges || 'Save')}</button>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  host.querySelector('[data-save]').addEventListener('click', () => {
    const v = host.querySelector('#ts-time').value;
    if (v) onSave(v);
    close();
  });
}

function workSheet(ctx, root, ww, onSave) {
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc('Work hours')}</span><button class="close" data-close>✕</button></div>
    <div class="fieldrow"><label>${esc('Start')}</label><input type="time" id="ww-start" value="${esc(ww.start || '09:00')}"></div>
    <div class="fieldrow"><label>${esc('End')}</label><input type="time" id="ww-end" value="${esc(ww.end || '17:00')}"></div>
    <button class="btn big" style="margin-top:10px" data-save>${esc(ctx.S.saveChanges || 'Save')}</button>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  host.querySelector('[data-save]').addEventListener('click', () => {
    const s = host.querySelector('#ww-start').value;
    const e = host.querySelector('#ww-end').value;
    if (s && e) onSave(s, e);
    close();
  });
}
