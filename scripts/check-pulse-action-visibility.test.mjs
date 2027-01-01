import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const css = read('pulse/pulse-visual-cleanup.css');
const resident = read('pulse/my-pulse-nova-resident.mjs');
const pages = ['pulse/index.html','pulse/home/index.html','pulse/connect/index.html','pulse/my-pulse/index.html','pulse/guide.html'];
test('every existing Pulse cleanup consumer loads the action visibility revision', () => {
  for (const p of pages) {
    const html=read(p);
    assert.match(html, /pulse-visual-cleanup\.css\?v=20261231-action-visibility/);
    assert.doesNotMatch(html, /pulse-visual-cleanup\.css\?v=20261224-cleanup1/);
  }
});
test('Nova real action controls remain explicit semantic buttons', () => {
  for (const label of ['Check Nova access','Accept Nova text consent','Withdraw Nova text consent','Send to Nova']) assert.ok(resident.includes('el("button","'+label+'")'));
  assert.match(resident,/accept\.disabled=s\.busy\|\|!confirm\.checked/);
  assert.match(resident,/if\(confirm\.checked\)void client\.consent\(true\)/);
  assert.match(css,/#myPulseView #myPulseNovaResident button:not\(\[hidden\]\)/);
  assert.match(css,/min-height: 44px/);
  assert.match(css,/background: var\(--nbl-action-fill\);\s*color: #fff;/);
});
test('disabled actions and hidden consent remain distinguishable and focus visible', () => {
  assert.match(css,/#myPulseView #myPulseNovaResident button:disabled,/);
  assert.match(css,/background: var\(--nbl-action-muted\);\s*color: var\(--nbl-action-muted-ink\);/);
  assert.match(css,/#myPulseView #myPulseNovaResident button\[hidden\], #myPulseView #myPulseNovaResident label\[hidden\] \{ display: none !important; \}/);
  assert.match(css,/outline: 3px solid var\(--nbl-action-ring\)/);
});
const L = hex => hex.match(/../g).map(v => parseInt(v,16)/255).map(v => v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(L(a),L(b))+.05)/(Math.min(L(a),L(b))+.05);
test('action palette meets 4.5:1 for named light and dark surface pairs', () => {
  for (const [a,b] of [['6d28d9','ffffff'],['5b21b6','f4f1eb'],['ddd6fe','1c1a17'],['4b5563','e5e7eb'],['c9c5d1','292731']]) assert.ok(ratio(a,b)>=4.5);
});
test('runtime Nova, dashboard and Connect hooks exist in the actual markup', () => {
  const html=read('pulse/index.html'),connect=read('pulse/connect/index.html');
  assert.match(html,/id="myPulseNovaResident"/);
  assert.match(html,/data-my-pulse-recheck/);
  assert.match(html,/id="myPulseDraftForm"/);
  for (const id of ['pulseIgCheck','pulseIgConnect','pulseInboxRefresh','pulseMemberRefresh','pulseIgRefresh']) {
    assert.ok(html.includes('id="'+id+'"'));
    assert.ok(connect.includes('id="'+id+'"'));
    assert.ok(css.includes('#'+id));
  }
});
