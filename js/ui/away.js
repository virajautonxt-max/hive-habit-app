// js/ui/away.js — the Away card shown over the normal Buzz content (§5.10).

import { esc } from '../util.js';

export function cardHTML(ctx) {
  const S = ctx.S;
  return `<div class="card" style="border:1.5px solid var(--honey);background:var(--honey-bg)">
    <div class="row">
      <img class="beeimg" src="art/bee-hello.svg" style="width:52px;height:52px;flex:none" alt="">
      <div style="flex:1;font-size:14px;color:#7A5610"><b>${esc(S.awayTitle)}</b><div style="font-size:12px">${esc(S.awaySub)}</div></div>
    </div>
  </div>`;
}
