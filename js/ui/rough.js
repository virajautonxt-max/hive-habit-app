// js/ui/rough.js — the rough-day banner and one-small-win card (§5.9).

import { esc } from '../util.js';
import { scoringFor } from '../logic.js';

export function bannerHTML(ctx, dayState) {
  const S = ctx.S;
  const mult = scoringFor(ctx.state).rough_day_multiplier || 2;
  const trigger = dayState && dayState.source === 'auto' && dayState.trigger_text
    ? ` You said “${esc(dayState.trigger_text)}” · <button class="link" data-undo-rough>${esc(S.undo)}</button>`
    : '';
  return `<div class="card" style="border:1.5px solid var(--honey);background:var(--honey-bg)">
    <div class="row"><span>🕯</span><div style="flex:1;font-size:14px;color:#7A5610"><b>${esc(S.smallWin)}</b> ${esc(S.penaltiesOff)} ${esc(S.honeyX(mult))}.${trigger}</div></div>
  </div>`;
}

export function smallWinHTML(ctx) {
  const S = ctx.S;
  const state = ctx.state;
  if (ctx.state.seededDemo) {
    return `<div class="card tight"><div class="ghead">${esc(S.oneSmallWin)}</div><button class="btn big" style="margin-top:8px" data-smallwin="demo_water">💧 ${esc(S.logOne('glass of water', 2))}</button></div>`;
  }
  const today = state.logs.filter((l) => l.date === ctx.today && l.type === 'habit').map((l) => l.ref_id);
  const mult = scoringFor(state).rough_day_multiplier || 2;
  const active = (state.habits || []).filter((h) => h.active !== false && !h.archived_at);
  const remaining = active.filter((h) => !today.includes(h.id));
  let label;
  let action = null;
  if (!active.length) {
    label = S.logHowYouFeel;
  } else if (!remaining.length) {
    label = S.everythingIn;
  } else {
    const pick = remaining.slice().sort((a, b) => (a.default_amount || 1) - (b.default_amount || 1))[0];
    const honey = Math.max(1, (pick.honey_flat != null ? pick.honey_flat : Math.floor((pick.honey_per_unit || 1) * (pick.default_amount || 1)))) * mult;
    label = S.logOne(pick.name.toLowerCase(), honey);
    action = pick.id;
  }
  const btn = action
    ? `<button class="btn big" style="margin-top:8px" data-smallwin="${esc(action)}">${esc(label)}</button>`
    : `<div class="sub" style="margin-top:8px;color:var(--ink)">${esc(label)}</div>`;
  return `<div class="card tight"><div class="ghead">${esc(S.oneSmallWin)}</div>${btn}</div>`;
}
