// js/ui/settings.js — the Settings screen (§5.16).

import { esc, iconHTML } from '../util.js';
import { scoringFor, DEFAULT_SETTINGS, pendingChangesFor } from '../logic.js';
import { exportState, importState } from '../store.js';
import { resetAiProbe } from '../ai.js';
import * as edit from './edit.js';
import { prompt as promptSheet, alert as alertSheet } from './sheet.js';

function toggle(ctx, key, val, onLabel, offLabel) {
  const on = !!val;
  return `<button class="pill" data-toggle="${key}" style="${on ? 'background:var(--honey);color:#4A3208;border:none;font-weight:700' : ''}">${on ? (onLabel || ctx.S.on) : (offLabel || ctx.S.off)}</button>`;
}

function row(label, inner) {
  return `<div class="fieldrow"><label>${esc(label)}</label><div class="val" style="justify-content:flex-end">${inner}</div></div>`;
}

export function render(ctx, root) {
  const S = ctx.S;
  const st = ctx.state.settings || {};
  const sc = scoringFor(ctx.state);
  const pending = pendingChangesFor(ctx.state, ctx.now());

  const routineRows = [
    ...ctx.state.habits.filter((h) => h.active !== false).map((h) => ({ type: 'habit', id: h.id, icon: h.icon, name: h.name })),
    ...ctx.state.badHabits.filter((h) => h.active !== false).map((h) => ({ type: 'bad', id: h.id, icon: h.icon, name: h.name })),
    ...ctx.state.anchors.map((a) => ({ type: 'anchor', id: a.id, icon: a.icon || { kind: 'emoji', value: '⏰' }, name: `${a.kind} · ${a.time}` })),
    ...(ctx.state.workWindow ? [{ type: 'work', id: ctx.state.workWindow.id, icon: { kind: 'emoji', value: '💼' }, name: `Work ${ctx.state.workWindow.start}–${ctx.state.workWindow.end}` }] : []),
    ...ctx.state.directions.map((d) => ({ type: 'direction', id: d.id, icon: d.icon, name: d.name })),
    ...ctx.state.goingOut.map((g) => ({ type: 'goingout', id: g.id, icon: g.icon, name: g.name })),
    ...ctx.state.rewards.map((r) => ({ type: 'reward', id: r.id, icon: r.icon, name: r.name })),
  ];

  const body = `<div class="body" style="padding:0 18px 14px;overflow-y:auto;display:flex;flex-direction:column;gap:9px">
    <div class="card tight">
      <div class="ghead">${esc(S.languageSpeech)}</div>
      ${row(S.speaking, `<select id="s-lang"><option>English</option></select>`)}
    </div>
    <div class="card tight">
      <div class="ghead">${esc(S.whereAiRuns)}</div>
      ${row('AI', `<select id="s-ai">${['phone', 'pc', 'none'].map((v) => `<option value="${v}" ${st.ai_host === v ? 'selected' : ''}>${v === 'phone' ? S.aiOnPhone : v === 'pc' ? S.aiOnComputer : S.aiNone}</option>`).join('')}</select>`)}
      <div class="fieldrow" id="ai-url-row" style="${st.ai_host === 'none' ? 'display:none' : ''}"><label>${esc(S.aiUrlLabel)}</label><div class="val"><input id="s-aiurl" value="${esc(st.ai_url || DEFAULT_SETTINGS.ai_url)}"></div></div>
      ${row(S.voiceInput, toggle(ctx, 'voice_input', st.voice_input))}
    </div>
    <div class="card tight">
      <div class="ghead">${esc(S.notifications)}</div>
      ${row('Wake', toggle(ctx, 'wake', st.notification_toggles?.wake))}
      ${row('Leave', toggle(ctx, 'leave', st.notification_toggles?.leave))}
      ${row(S.planPingTime, toggle(ctx, 'plan_ping', st.notification_toggles?.plan_ping))}
      ${row(S.planPingTime, `<input type="time" id="s-ping" value="${esc(st.plan_ping_time || '20:00')}">`)}
      ${row(S.eveningStartTime, `<input type="time" id="s-eve" value="${esc(st.evening_start || '17:00')}">`)}
      ${row(S.windDownTitle, toggle(ctx, 'wind_down', st.notification_toggles?.wind_down))}
    </div>
    <div class="card tight">
      <div class="ghead">${esc(S.quietHours)}</div>
      ${row(S.quietHours, toggle(ctx, 'quiet', !!st.quiet_hours))}
      ${st.quiet_hours ? row('From · To', `<input type="time" id="s-qfrom" value="${esc(st.quiet_hours.from || '22:00')}"><input type="time" id="s-qto" value="${esc(st.quiet_hours.to || '07:00')}">`) : ''}
    </div>
    <div class="card tight">
      ${row(S.haptics, toggle(ctx, 'haptics', st.haptics !== false))}
      ${row(S.appPin, `<button class="btn small" data-pin>${st.pin ? 'Clear PIN' : 'Set PIN'}</button>`)}
    </div>
    <div class="card tight">
      <div class="ghead">${esc(S.yourRoutine)}</div>
      ${routineRows.map((r) => `<div class="listrow"><span>${iconHTML(r.icon)}</span><span class="lr-name">${esc(r.name)}</span><button class="btn small" data-edit="${esc(r.type)}|${esc(r.id)}">${esc(S.edit)}</button></div>`).join('')}
      <button class="link" data-add="habit">+ ${esc(S.goodHabits)}</button> · <button class="link" data-add="reward">+ ${esc(S.treats)}</button>
    </div>
    <div class="card tight">
      <div class="ghead">${esc(S.scoring)} <span class="sum">${esc(S.scoringReadOnly)}</span></div>
      ${row('Wake bonus', `<span class="honey-num">+${sc.wake_on_time_bonus}</span>`)}
      ${row('Leave bonus', `<span class="honey-num">+${sc.leave_on_time_bonus}</span>`)}
      ${row('Arrival bonus', `<span class="honey-num">+${sc.arrival_on_time_bonus}</span>`)}
      ${row('Urge bonus', `<span class="honey-num">+${sc.urge_resisted_bonus}</span>`)}
      ${row('Rough ×', `<span class="honey-num">×${sc.rough_day_multiplier}</span>`)}
      ${pending.map((p) => `<div class="foot">${esc(p.field)} → ${esc(p.new_value)} · ${esc(S.pending)}</div>`).join('')}
    </div>
    <div class="card tight">
      <div class="ghead">${esc(S.backup)}</div>
      <div class="row" style="margin-top:8px"><button class="btn small" data-export>${esc(S.export)}</button><button class="btn small" data-import>${esc(S.import)}</button><input type="file" id="s-file" accept="application/json" style="display:none"></div>
    </div>
  </div>`;

  root.innerHTML = `<div class="screen"><div class="top"><div class="tl"><div class="date">${esc(S.gearLabel)}</div><div class="title">${esc(S.settings)}</div></div><div class="tr"><button class="btn ghost small" data-back>‹ ${esc(S.back)}</button></div></div>${body}</div>`;
  bind(ctx, root);
}

function bind(ctx, root) {
  const S = ctx.S;
  const st = ctx.state.settings;
  root.querySelector('[data-back]').addEventListener('click', () => ctx.closeSettings());
  root.querySelector('#s-ai')?.addEventListener('change', (e) => {
    st.ai_host = e.target.value;
    root.querySelector('#ai-url-row').style.display = st.ai_host === 'none' ? 'none' : '';
    resetAiProbe();
    ctx.save();
  });
  root.querySelector('#s-aiurl')?.addEventListener('change', (e) => { st.ai_url = e.target.value; resetAiProbe(); ctx.save(); });
  root.querySelector('#s-lang')?.addEventListener('change', (e) => { st.language = e.target.value; ctx.save(); });
  root.querySelector('#s-ping')?.addEventListener('change', (e) => { st.plan_ping_time = e.target.value; ctx.save(); });
  root.querySelector('#s-eve')?.addEventListener('change', (e) => { st.evening_start = e.target.value; ctx.save(); });
  root.querySelector('#s-qfrom')?.addEventListener('change', (e) => { st.quiet_hours = st.quiet_hours || {}; st.quiet_hours.from = e.target.value; ctx.save(); });
  root.querySelector('#s-qto')?.addEventListener('change', (e) => { st.quiet_hours = st.quiet_hours || {}; st.quiet_hours.to = e.target.value; ctx.save(); });

  root.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => {
    const key = b.getAttribute('data-toggle');
    st.notification_toggles = st.notification_toggles || {};
    if (key === 'voice_input') st.voice_input = !st.voice_input;
    else if (key === 'haptics') st.haptics = st.haptics === false;
    else if (key === 'quiet') st.quiet_hours = st.quiet_hours ? null : { from: '22:00', to: '07:00' };
    else st.notification_toggles[key] = !st.notification_toggles[key];
    ctx.save();
    ctx.refresh();
  }));

  root.querySelector('[data-pin]')?.addEventListener('click', async () => {
    if (st.pin) { st.pin = null; ctx.save(); ctx.refresh(); return; }
    const p = await promptSheet({ title: S.appPin, label: '4-digit PIN', inputType: 'text', okLabel: 'Set PIN', hint: 'Optional · locks the app on this device' });
    if (p == null) return;
    if (/^\d{4}$/.test(p)) { st.pin = p; ctx.save(); ctx.refresh(); }
    else await alertSheet({ title: S.appPin, message: 'PIN must be 4 digits.' });
  });

  root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
    const [type, id] = b.getAttribute('data-edit').split('|');
    edit.open(ctx, root, type, id);
  }));
  root.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => {
    edit.open(ctx, root, b.getAttribute('data-add'), null);
  }));
  root.querySelector('[data-export]')?.addEventListener('click', () => exportState(ctx.state));
  root.querySelector('[data-import]')?.addEventListener('click', () => root.querySelector('#s-file').click());
  root.querySelector('#s-file')?.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const imported = await importState(f);
      Object.keys(ctx.state).forEach((k) => delete ctx.state[k]);
      Object.assign(ctx.state, imported);
      ctx.save();
      ctx.refresh();
    } catch (err) {
      await alertSheet({ title: S.backup, message: 'Could not import that file.' });
    }
  });
}
