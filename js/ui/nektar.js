// js/ui/nektar.js — the Nektar tab: honey pot and treats (§5.12).

import { esc, iconHTML } from '../util.js';
import {
  hiveDateStr, savedHoney, weeklyAverage, honeyForMonth, weeksToGo, monthKey, suggestIcon,
} from '../logic.js';
import { tabPage, beeHTML } from './components.js';
import * as edit from './edit.js';

let waitUntil = 0;
let waitTimer = null;

export function render(ctx, root) {
  if (ctx.state.seededDemo) {
    renderDemo(ctx, root);
    return;
  }
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  const saved = savedHoney(ctx.state.logs, ctx.state.redemptions);
  const month = honeyForMonth(ctx.state.logs, monthKey(D));
  const avg = weeklyAverage(ctx.state.logs, now);
  const active = ctx.state.rewards.filter((r) => r.active !== false);

  // The featured card is only the confirm step (a treat tapped "Redeem"), or
  // the goal line, or a calm empty state — never a half-filled confirm card.
  const featured = ctx.state.featuredRewardId ? active.find((r) => r.id === ctx.state.featuredRewardId) : null;
  const goal = active.find((r) => r.is_goal);

  let featuredHTML = '';
  if (featured) {
    const ready = saved >= featured.honey_price;
    const weeks = weeksToGo(saved, featured.honey_price, avg);
    const left = Math.max(0, saved - featured.honey_price);
    featuredHTML = `<div class="card" style="border:1.5px solid var(--honey);background:var(--honey-bg)">
      <div class="row">${beeHTML(ctx, 'cheer', { size: 46 })}
        <div style="flex:1;font-size:14px"><b>${esc(featured.name)}</b><div class="mut" style="font-size:12px">${featured.honey_price} honey · ${ready ? esc(S.readyNow) : esc(S.moreWeeks(weeks))}</div></div>
      </div>
      <div style="font-size:14px;color:#7A5610;margin:8px 0 2px">${esc(S.spendQ(featured.honey_price, featured.name, left))}</div>
      <button class="btn big" style="width:100%;margin-top:7px" data-wait>${esc(S.wait10)}</button>
      <div class="mut" style="font-size:12px;margin-top:6px">${esc(S.waitHelper)}</div>
      <div class="row" style="margin-top:7px"><span class="mut" style="font-size:12px;margin-right:auto">${esc(S.yesIsSmall)}</span><button class="btn small" data-spend="${esc(featured.id)}">${esc(S.yesSpend(featured.honey_price))}</button><button class="btn small" data-no>${esc(S.no)}</button></div>
    </div>`;
  } else if (goal) {
    const ready = saved >= goal.honey_price;
    const need = Math.max(0, goal.honey_price - saved);
    const weeks = weeksToGo(saved, goal.honey_price, avg);
    featuredHTML = `<div class="card" style="border:1.5px solid var(--honey);background:var(--honey-bg)">
      <div class="row">${beeHTML(ctx, 'cheer', { size: 46 })}
        <div style="flex:1;font-size:14px"><b>${esc(S.savingFor)} ${esc(goal.name)}</b><div class="mut" style="font-size:12px">${ready ? esc(S.readyNow) : `${esc(S.moreHoney(need))} · ${esc(S.moreWeeks(weeks))}`}</div></div>
      </div>
      <div class="foot" style="margin-top:8px">${esc(S.goalHint)}</div>
    </div>`;
  } else {
    featuredHTML = `<div class="card" style="border:1.5px dashed var(--honey-brd);background:var(--honey-bg)">
      <div class="row">${beeHTML(ctx, 'hello', { size: 46 })}<div class="sub" style="flex:1">${esc(S.noTreatChosen)}</div></div>
    </div>`;
  }

  const treats = active.filter((r) => r.id !== (featured && featured.id)).slice(0, 5);
  const treatRows = treats.map((r) => {
    const ready = saved >= r.honey_price;
    const need = Math.max(0, r.honey_price - saved);
    const weeks = weeksToGo(saved, r.honey_price, avg);
    const action = ready
      ? `<button class="btn small" data-redeem="${esc(r.id)}">${esc(S.redeem)}</button>`
      : `<span class="mut" style="text-align:right;font-size:13px;font-weight:600">${need} honey to go</span>`;
    return `<div class="listrow"><span>${iconHTML(r.icon)}</span><span class="lr-name">${esc(r.name)}<small class="lr-sub">${r.honey_price} honey · ${ready ? esc(S.readyNow) : esc(S.moreWeeks(weeks))}</small></span><button class="more-bare" data-treat-more="${esc(r.id)}">⋯</button>${action}</div>`;
  }).join('');

  const redemptions = ctx.state.redemptions.slice().reverse();
  const past = `<div class="card tight"><button class="ghead" data-past style="width:100%;background:none;border:none;padding:0;text-align:left">${esc(S.pastTreats(redemptions.length))}</button><div class="past" style="display:none">${redemptions.map((r) => {
    const reward = ctx.state.rewards.find((x) => x.id === r.reward_id);
    return `<div class="listrow"><span>${reward ? iconHTML(reward.icon) : '🍯'}</span><span class="lr-name">${esc(reward ? reward.name : 'Treat')}<small class="lr-sub">${esc(r.date)}</small></span><span class="bad">−${esc(r.honey_spent)}</span></div>`;
  }).join('')}</div></div>`;

  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <div class="row" style="gap:12px"><img class="beeimg" src="art/honey-pot.svg" style="width:72px;height:72px;flex:none" alt=""><div class="sub" style="flex:1">${esc(S.nektarSaved(saved, month, avg))}</div></div>
    ${featuredHTML}
    <div class="card tight">${treatRows}<button class="link" data-add-treat>${esc(S.addTreat)}</button></div>
    ${past}
  </div>`;
  root.innerHTML = tabPage(ctx, 'nektar', { date: S.tabNektar, title: S.honeyPot, honey: saved }, body);
  bind(ctx, root, featured);
}

function renderDemo(ctx, root) {
  const S = ctx.S;
  const saved = savedHoney(ctx.state.logs, ctx.state.redemptions);
  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <div class="row" style="gap:12px"><img class="beeimg" src="art/honey-pot.svg" style="width:72px;height:72px;flex:none" alt=""><div class="sub" style="flex:1">${saved} honey saved · +68 in the last 4 weeks · ≈ 17/week. Redeem always asks first.</div></div>
    <div class="card" style="border:1.5px solid var(--honey);background:var(--honey-bg)">
      <div class="row">${beeHTML(ctx, 'cheer', { size: 46 })}<div style="flex:1;font-size:14px"><b>Takeaway night</b><div class="mut" style="font-size:12px">100 honey · ready now</div></div></div>
      <div style="font-size:14px;color:#7A5610;margin:8px 0 2px">Spend 100 honey on Takeaway night? You\u2019d have 140 left.</div>
      <button class="btn big" style="width:100%;margin-top:7px" data-wait>${esc(S.wait10)}</button>
      <div class="row" style="margin-top:7px"><span class="mut" style="font-size:12px;margin-right:auto">${esc(S.yesIsSmall)}</span><button class="btn small" data-spend="demo_takeaway">${esc(S.yesSpend(100))}</button><button class="btn small" data-no>${esc(S.no)}</button></div>
    </div>
    <div class="card tight">
      <div class="listrow"><span>☕</span><span class="lr-name">Fancy coffee<small class="lr-sub">30 honey · ready now</small></span><button class="more-bare">⋯</button><button class="btn small">Redeem</button></div>
      <div class="listrow"><span>📚</span><span class="lr-name">New book<small class="lr-sub">300 honey · ${esc(S.moreWeeks(4))}</small></span><button class="more-bare">⋯</button><span class="mut" style="text-align:right;font-size:13px;font-weight:600">60 honey to go</span></div>
      <div class="listrow"><span>🧴</span><span class="lr-name">Fancy soap set<small class="lr-sub">500 honey · ${esc(S.moreWeeks(16))}</small></span><button class="more-bare">⋯</button><span class="mut" style="text-align:right;font-size:13px;font-weight:600">260 honey to go</span></div>
      <button class="link">${esc(S.addTreat)}</button>
    </div>
    <div class="card tight"><button class="ghead" style="width:100%;background:none;border:none;padding:0;text-align:left">${esc(S.pastTreats(2))}</button></div>
  </div>`;
  root.innerHTML = tabPage(ctx, 'nektar', { date: S.tabNektar, title: S.honeyPot, honey: saved }, body);
  root.querySelector('[data-wait]')?.addEventListener('click', () => ctx.refresh());
  root.querySelector('[data-spend]')?.addEventListener('click', (e) => ctx.act.redeemReward(e.currentTarget.getAttribute('data-spend')));
  root.querySelector('[data-no]')?.addEventListener('click', () => { ctx.state.featuredRewardId = null; ctx.save(); ctx.refresh(); });
}

function bind(ctx, root, featured) {
  const S = ctx.S;
  root.querySelector('[data-spend]')?.addEventListener('click', (e) => ctx.act.redeemReward(e.currentTarget.getAttribute('data-spend')));
  root.querySelector('[data-no]')?.addEventListener('click', () => { ctx.state.featuredRewardId = null; ctx.save(); ctx.refresh(); });
  root.querySelector('[data-wait]')?.addEventListener('click', () => {
    waitUntil = Date.now() + 10 * 60000;
    ctx.refresh();
  });
  root.querySelectorAll('[data-redeem]').forEach((b) => b.addEventListener('click', () => {
    ctx.state.featuredRewardId = b.getAttribute('data-redeem');
    ctx.save(); ctx.refresh();
  }));
  root.querySelectorAll('[data-treat-more]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = b.getAttribute('data-treat-more');
    const host = document.createElement('div');
    host.innerHTML = `<div class="scrim"></div><div class="sheet"><div class="sheeth"><span class="sh-title">${esc(S.treats)}</span><button class="close" data-close>✕</button></div>
      <button class="dayopt" data-goal="${esc(id)}"><span class="dicon">🎯</span><span><span class="dname">${esc(S.makeGoal)}</span></span></button>
      <button class="dayopt" data-edit="${esc(id)}"><span class="dicon">✏️</span><span><span class="dname">${esc(S.edit)}</span></span></button></div>`;
    (root.querySelector('.screen') || root).appendChild(host);
    host.querySelector('[data-close]').addEventListener('click', () => ctx.refresh());
    host.querySelector('.scrim').addEventListener('click', () => ctx.refresh());
    host.querySelector('[data-goal]').addEventListener('click', () => {
      ctx.state.rewards.forEach((r) => { r.is_goal = r.id === id; });
      ctx.save(); ctx.refresh();
    });
    host.querySelector('[data-edit]').addEventListener('click', () => edit.open(ctx, root, 'reward', id));
  }));
  root.querySelector('[data-add-treat]')?.addEventListener('click', () => addTreatSheet(ctx, root));
  root.querySelector('[data-past]')?.addEventListener('click', () => {
    const p = root.querySelector('.past');
    if (p) p.style.display = p.style.display === 'none' ? '' : 'none';
  });
}

// In-app "Add a treat" sheet (bug 8/15): name + price + an emoji from the
// keyword map, never a remote/stock image and never a native prompt().
function addTreatSheet(ctx, root) {
  const S = ctx.S;
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(S.addTreat)}</span><button class="close" data-close>✕</button></div>
    <div class="fieldrow"><label>${esc(S.name)}</label><div class="val"><input id="treat-name" placeholder="${esc(S.name)}" style="font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;padding:9px 10px;width:100%"></div></div>
    <div class="fieldrow"><label>Honey price</label><div class="val"><input id="treat-price" type="number" value="30" min="1" max="999" style="font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;padding:9px 10px;width:100%"></div></div>
    <div class="fieldrow"><label>${esc(S.icon)}</label><div class="val"><input id="treat-emoji" style="font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;padding:9px 10px;width:64px;text-align:center"></div></div>
    <button class="btn big" style="margin-top:12px" data-add-save>${esc(S.addTreat)}</button>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  const nameInput = host.querySelector('#treat-name');
  const emojiInput = host.querySelector('#treat-emoji');
  let iconTouched = false;
  const suggest = () => {
    if (iconTouched) return; // never overwrite a manually chosen emoji
    const n = nameInput.value.trim();
    const ic = suggestIcon(n);
    // No match keeps an empty emoji value; the fallback letter renders in a hexagon.
    emojiInput.value = ic.value || '';
    emojiInput.placeholder = ic.fallback_letter || '🍯';
  };
  nameInput.addEventListener('input', suggest);
  emojiInput.addEventListener('input', () => { iconTouched = true; });
  setTimeout(() => nameInput.focus(), 50);
  host.querySelector('[data-add-save]').addEventListener('click', () => {
    const name = nameInput.value.trim();
    if (!name) { nameInput.focus(); return; }
    const price = parseInt(host.querySelector('#treat-price').value, 10) || 30;
    const emoji = emojiInput.value.trim();
    const icon = emoji ? { kind: 'emoji', value: emoji, fallback_letter: name[0].toUpperCase() } : suggestIcon(name);
    ctx.state.rewards.push({
      id: 'reward_' + Date.now(), name,
      icon,
      honey_price: Math.min(999, Math.max(1, price)), is_goal: false, active: true,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    ctx.save(); ctx.refresh();
  });
}
