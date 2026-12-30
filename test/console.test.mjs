import assert from 'node:assert/strict';
import test from 'node:test';

import { parseLogsPage, parseOverviewPage, parsePassPage, parseUsagePage } from '../plugin-src/host/console.mjs';

const figures = `
<div class="figs">
  <div class="fig"><div class="k">Spent this month</div><div class="v"><span class="usdx" data-full="$0.000000">$0.00</span></div><div class="s">2,138 requests · 1 model</div></div>
  <div class="fig"><div class="k">Median TTFB</div><div class="v"><span class="dot" title="Median">2674 ms</span></div><div class="s">99.9% success · 0 failovers</div></div>
</div>`;

test('parseOverviewPage reads figures, spend bars, where-it-went and recent rows', () => {
  const html = `
    <div class="eyebrow">Console · December 2026</div>
    ${figures}
    <div class="ov-panels">
      <div class="bars" data-spend><div class="bar" data-t="Dec 1 · $0.000000"></div><div class="bar" data-t="Dec 2 · $0.001500"></div></div>
      <ul class="wlist"><li class="wrow"><span class="nm" title="deepseek/deepseek-v4.1-flash-1214">deepseek/deepseek-v4.1-flash-1214</span><span class="sh">—</span><span class="sp"><span class="usdx" data-full="$0.000000">$0.00</span></span></li></ul>
      <div class="wfoot">2,138 requests · 862.9M tokens this month</div>
    </div>
    <div class="rq recent" role="table">
      <div class="tr row" role="row" id="r-01a2c480-7aab-73e5-b6cb-26fdec8b94d1">
        <span class="t" role="cell"><a href="/console/logs?req=01a2c480-7aab-73e5-b6cb-26fdec8b94d1">12-30 01:11</a></span>
        <span class="m" role="cell">deepseek/deepseek-v4.1-flash-1214</span>
        <span class="p" role="cell"><span class="pn">RouterPlus</span></span>
        <span role="cell"><span class="pill live"><span class="d"></span>completed</span></span>
        <span class="n" role="cell">157,964 / 494</span>
        <span class="n" role="cell">1920ms</span>
        <span class="n" role="cell"><span class="byok" title="Paid by your RouterPlus Pass">PASS</span> <span class="usdx" data-full="$0.001732">$0.001732</span></span>
      </div>
    </div>`;
  const page = parseOverviewPage(html);
  assert.equal(page.figures[0].key, 'Spent this month');
  assert.equal(page.figures[0].kind, 'usd');
  assert.equal(page.figures[1].kind, 'ms');
  assert.equal(page.figures[1].number, 2674);
  assert.deepEqual(page.spendBars, [{ label: 'Dec 1', value: 0 }, { label: 'Dec 2', value: 0.0015 }]);
  assert.equal(page.where[0].name, 'deepseek/deepseek-v4.1-flash-1214');
  assert.equal(page.recent.length, 1);
  assert.equal(page.recent[0].id, '01a2c480-7aab-73e5-b6cb-26fdec8b94d1');
  assert.equal(page.recent[0].ttfbMs, 1920);
  assert.equal(page.recent[0].cost, 0.001732);
  assert.equal(page.recent[0].paidByPass, true);
});

test('parseUsagePage reads grouped rows and figures', () => {
  const html = `${figures}
    <div class="tbox ug-box"><div class="rq ug" role="table" aria-label="Usage by model">
      <div class="tr th" role="row"><span>Model</span></div>
      <div class="tr" role="row">
        <span class="nm" role="cell"><span class="t2">deepseek/deepseek-v4.1-flash-1214</span></span>
        <span class="n" role="cell">2,138</span>
        <span class="n" role="cell">860.6M</span>
        <span class="n" role="cell">2.2M</span>
        <span class="n" role="cell">2674 ms</span>
        <span class="n ok" role="cell">99.9%</span>
        <span class="n" role="cell"><span class="usdx" data-full="$0.000000">$0.00</span></span>
        <span class="shr" role="cell"><span class="pc">—</span></span>
      </div>
    </div></div>
    <p class="ug-note">Spend here is credit only.</p>`;
  const page = parseUsagePage(html);
  assert.equal(page.group, 'model');
  assert.equal(page.rows.length, 1);
  assert.deepEqual(page.rows[0], {
    name: 'deepseek/deepseek-v4.1-flash-1214',
    requests: 2138,
    inputTokens: 860600000,
    outputTokens: 2200000,
    ttfbMs: 2674,
    success: 99.9,
    spend: 0,
    share: null,
  });
  assert.equal(page.notes[0], 'Spend here is credit only.');
});

test('parseLogsPage reads counts, rows, pagination and the request drawer', () => {
  const html = `
    <a class="lpill on" href="/console/logs">All <span class="ct">2,209</span></a>
    <a class="lpill" href="/console/logs?outcome=completed">Completed <span class="ct">2,206</span></a>
    <a class="lpill" href="/console/logs?outcome=errors">Errors <span class="ct">3</span></a>
    <div class="rq logs" role="table">
      <div class="tr row" role="row" id="r-01a2c4a0-2346-7b32-bde8-05c636881100">
        <span class="t" role="cell"><a href="/console/logs?req=01a2c4a0-2346-7b32-bde8-05c636881100">12-30 01:45</a></span>
        <span class="m" role="cell">deepseek/deepseek-v4.1-flash-1214</span>
        <span class="p" role="cell"><span class="pn">RouterPlus</span></span>
        <span role="cell"><span class="pill live"><span class="d"></span>completed</span></span>
        <span class="n" role="cell">269268 / 702</span>
        <span class="n" role="cell">1814ms</span>
        <span class="n" role="cell"><span class="usdx" data-full="$0.003310">$0.003310</span></span>
      </div>
    </div>
    <div id="logFoot"><div class="lfoot"><span class="note">1–50 of 2,209 requests · last 30 days</span><div class="pg"><a class="btn sm" href="/console/logs?page=2">Older →</a></div></div></div>
    <aside class="drawer" id="reqDrawer">
      <span class="dr-id" title="01a2c4a0-2346-7b32-bde8-05c636881100">01a2c4a0-2346-7b32-bde8-05c636881100</span>
      <dl class="dr-kv"><dt>Model</dt><dd title="m">deepseek/deepseek-v4.1-flash-1214</dd><dt>Tokens</dt><dd>269268 / 702 · 266368 cached</dd><dt>TTFB</dt><dd title="1814 ms">1814 ms</dd></dl>
      <ol class="atts"><li class="att"><div><div class="at">RouterPlus · completed</div><div class="ad">01:45:59.058 · first byte 1814 ms</div></div></li></ol>
      <div class="cl"><span>2900 in × $0.30 /1M</span><span>$0.000870</span></div>
      <p class="dr-note">Your RouterPlus Pass paid for this request.</p>
    </aside>`;
  const page = parseLogsPage(html);
  assert.equal(page.counts.all, 2209);
  assert.equal(page.counts.completed, 2206);
  assert.equal(page.counts.errors, 3);
  assert.equal(page.total, 2209);
  assert.equal(page.hasNext, true);
  assert.equal(page.nextPage, 2);
  assert.equal(page.rows.length, 1);
  assert.equal(page.rows[0].ttfbMs, 1814);
  assert.equal(page.detail.id, '01a2c4a0-2346-7b32-bde8-05c636881100');
  assert.equal(page.detail.ttfbMs, 1814);
  assert.equal(page.detail.attempts.length, 1);
  assert.equal(page.detail.costLines[0].value, '$0.000870');
});

test('parsePassPage reads Pass usage, renewal, tiers and balance', () => {
  const html = `
    <a class="cx-bal" href="/console/billing"><div class="k">Balance</div><div class="v"><span class="usdx" data-full="$0.000000">$0.00</span></div><div class="s"><span class="usdx" data-full="$0.000000">$0.00</span> credited · <span class="usdx" data-full="$0.000000">$0.00</span> spent</div></a>
    <div class="ps-card pa violet">
      <h2>RouterPlus Pass</h2>
      <div class="ps-used">$13.18 <small>of $125 used</small></div>
      <div class="ps-bar" role="img" aria-label="11% used"><i></i></div>
      <div class="ps-facts"><span>Renews January 27 for $5</span></div>
      <div class="ps-row ps-credit"><p><b>Pay as you go</b><br>On, but you have no credit.</p></div>
    </div>
    <div class="ps-card ps-row ps-payment"><div><h2>Payment method</h2><p>Card ending 9696.</p></div></div>
    <div class="ps-card" id="plans"><h2>Your plan</h2><div class="ps-tiers">
      <div class="ps-tier on"><div class="ps-tier-row"><span class="ps-tier-name"><b>Pass</b><span>$125 of usage</span></span><span class="ps-tier-price">$5 a month</span><span class="ps-tier-end">Current plan</span></div></div>
      <div class="ps-tier"><div class="ps-tier-row"><span class="ps-tier-name"><b>Pass Plus</b><span>$260 of usage</span></span><span class="ps-tier-price">$10 a month</span><span class="ps-tier-end">Back soon</span></div></div>
    </div></div>`;
  const pass = parsePassPage(html);
  assert.equal(pass.hasPass, true);
  assert.equal(pass.planName, 'RouterPlus Pass');
  assert.equal(pass.usedUsd, 13.18);
  assert.equal(pass.allowanceUsd, 125);
  assert.equal(pass.usedPercent, 11);
  assert.equal(pass.renews, 'Renews January 27 for $5');
  assert.equal(pass.paymentMethod, 'Card ending 9696.');
  assert.match(pass.payAsYouGo, /Pay as you go/);
  assert.equal(pass.balanceUsd, 0);
  assert.equal(pass.tiers.length, 2);
  assert.equal(pass.tiers[0].active, true);
  assert.equal(pass.tiers[0].name, 'Pass');
});
