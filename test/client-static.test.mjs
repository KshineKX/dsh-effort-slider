import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8')

test('client bundle keeps the ModuleLoader contract and the package id', () => {
  assert.match(source, /window\.__ModuleLoader__\.load\(/)
  assert.match(source, /id: 'dsh-effort-slider'/)
  assert.match(source, /inject: \['slots', 'modelDirectories', 'sessions', 'locale'/)
  assert.match(source, /apply\(ctx\)/)
})

test('per-stop accent colours: Low green, High blue, Ultra purple, via data-effort', () => {
  assert.match(source, /rail\[data-effort="low"\] \.dsh-codex-reasoning-effort-slider-fill\{background:linear-gradient\(90deg,#34d399 0%,#22c55e 100%\)\}/)
  assert.match(source, /rail\[data-effort="high"\] \.dsh-codex-reasoning-effort-slider-fill\{background:linear-gradient\(90deg,#60a5fa 0%,#3988f6 100%\)\}/)
  assert.match(source, /popup\[data-effort="low"\] .*heading\{color:#22c55e\}/)
  assert.match(source, /popup\[data-effort="high"\] .*heading\{color:#3989e9\}/)
  assert.match(source, /trigger\[data-effort="low"\] .*trigger-effort\{color:#22c55e\}/)
  assert.match(source, /trigger\[data-effort="high"\] .*trigger-effort\{color:#3989e9\}/)
  assert.ok(source.includes("'data-effort': visualEffort || ''"))
  assert.ok(source.includes('const triggerLabel = currentLabel'), 'trigger label must follow the previewed stop, like the popup')
})

test('intermediate native effort levels reach the rail and Max/Ultra stay separate', () => {
  assert.match(source, /const labels = \{ off: 'Off', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', max: 'Max', ultra: 'Ultra' \}/)
  assert.match(source,/const nativeEfforts/)
  assert.doesNotMatch(source,/order\.includes\(e\.id\)/)
  assert.match(source,/const ULTRA = '@effort-slider\/ultra'/)
  assert.match(source,/const wire=id===ULTRA\?'max':id/)
  assert.match(source, /rail\[data-effort="medium"\] \.dsh-codex-reasoning-effort-slider-fill\{background:linear-gradient\(90deg,#2dd4bf 0%,#0d9488 100%\)\}/)
  assert.match(source, /rail\[data-effort="xhigh"\] \.dsh-codex-reasoning-effort-slider-fill\{background:linear-gradient\(90deg,#a78bfa 0%,#7c3aed 100%\)\}/)
  assert.match(source, /popup\[data-effort="medium"\] .*heading\{color:#0d9488\}/)
  assert.match(source, /popup\[data-effort="xhigh"\] .*heading\{color:#7c3aed\}/)
})

test('Max has its own amber accent and keeps drifting without Fast', () => {
  assert.match(source, /rail\[data-effort="max"\] \.dsh-codex-reasoning-effort-slider-fill\{background:linear-gradient\(90deg,#fbbf24 0%,#f97316 100%\)\}/)
  assert.match(source, /popup\[data-effort="max"\] .*heading\{color:#f59e0b\}/)
  assert.match(source, /trigger\[data-effort="max"\] .*trigger-effort\{color:#f59e0b\}/)
  assert.match(source, /popup\[data-effort="max"\] \.dsh-codex-reasoning-effort-slider-sparks\{opacity:1\}/)
  assert.match(source, /const isMax = current\.effort === 'max'/)
  assert.match(source, /isMax \? \(current\.fast \? 95 : 68\)/)
  assert.match(source, /const span = current\.ultra \? 1200 : isMax \? 800 : 600/)
})

test('fast mode drifts the spark dots on the compositor, high faster than low', () => {
  assert.match(source, /\.dsh-codex-reasoning-effort-slider-sparks-track\{[^}]*animation:dsh-codex-reasoning-effort-slider-sparkdrift/)
  assert.match(source, /@keyframes dsh-codex-reasoning-effort-slider-sparkdrift\{from\{transform:translate3d\(0,0,0\)\}to\{transform:translate3d\(-50%,0,0\)\}\}/)
  assert.match(source, /const effortSpeed = current\.effort === 'low' \? 0\.18 : current\.effort === 'high' \? 0\.45 : 0\.3/)
  assert.match(source, /current\.fast \? 120 \* effortSpeed : 0/)
  assert.match(source, /current\.ultra\s*\n?\s*\? \(current\.fast \? 118 : 68\)/)
  assert.match(source, /animation\.updatePlaybackRate\(speed \* sparkBaseSeconds \/ sparkTileWidth\)/)
  assert.match(source, /const span = current\.ultra \? 1200 : isMax \? 800 : 600/)
  assert.match(source, /const eased = accelerating \? 1 \+ c3 \* q \* q \* q \+ c1 \* q \* q : p \* p \* \(3 - 2 \* p\)/)
  assert.match(source, /seconds\.toFixed\(3\) \+ 's'/)
  assert.match(source, /effort: visualEffort/)
  assert.ok(!source.includes('m.travel'), 'the per-frame particle travel must be gone; CSS owns the drift')
  assert.ok(/const retime = normalSparkDrift\(track\)/.test(source), 'the dot sprite must be painted once, not every frame')
})

test('client bundle replaces the composer model seat through the documented priority rule', () => {
  assert.match(source, /name: 'conversation\.input\.model'/)
  assert.match(source, /priority: -1/)
})

test('client bundle copies the Codex replica structure', () => {
  for (const needle of [
    'dsh-codex-reasoning-effort-slider-trigger',
    'dsh-codex-reasoning-effort-slider-rail',
    'dsh-codex-reasoning-effort-slider-knob',
    'dsh-codex-reasoning-effort-slider-popup',
    'Ultra',
    '快速模式',
    'requestAnimationFrame',
  ]) {
    assert.ok(source.includes(needle), 'missing replica detail: ' + needle)
  }
})

test('the rail geometry is self-consistent: 26px knob inside a 26px rail, fill reaches the end', () => {
  assert.match(source, /\*var\(--dsh-codex-reasoning-effort-slider-pos,0\) \+ 26px\)/)
  assert.match(source, /top:0;width:26px;height:26px;border-radius:50%/)
  assert.ok(!source.includes('top:-2px;width:30px;height:30px'), 'knob must not stick out of the rail')
  assert.ok(!source.includes('*var(--dsh-codex-reasoning-effort-slider-pos,0) + 15px)'), 'old half-knob fill width must be gone')
})

test('the knob is an opaque white puck and the fill is rounded at every stop', () => {
  assert.match(source, /background:linear-gradient\(180deg,#ffffff 0%,#eef0f3 100%\)/)
  assert.ok(
    !/\.dsh-codex-reasoning-effort-slider-knob\{[^}]*var\(--dsw-alias-bg-layer-2\)/.test(source),
    'knob must not use a theme token that can be translucent',
  )
  assert.match(source, /border-radius:16px;overflow:hidden/)
  assert.ok(!source.includes('border-radius:16px 0 0 16px'), 'fill must not keep a square right edge')
})

test('tooltips use native theme fill over an opaque base', () => {
  const tooltipRule = /\.dsh-codex-reasoning-effort-slider-tooltip\{[^}]*\}/.exec(source)
  assert.ok(tooltipRule, 'tooltip rule must exist')
  assert.ok(tooltipRule[0].includes('linear-gradient(var(--dsw-specific-menu,transparent),var(--dsw-specific-menu,transparent)),var(--dsw-alias-bg-layer-2,#24262d)'), 'tooltip must use an opaque base with theme fill')
})

test('dragging tracks the finger before snapping without fixed white markers', () => {
  assert.doesNotMatch(source,/slider-dot/)
  assert.doesNotMatch(source,/setHovered/)
  assert.match(source, /function ratioAt\(event\)/)
  assert.match(source, /setDragPos\(ratioAt\(event\)\)/)
  assert.match(source, /dragPos === null \? fraction : dragPos/)
  assert.ok(source.includes('dragging .dsh-codex-reasoning-effort-slider-fill'))
  assert.ok(source.includes('dragging .dsh-codex-reasoning-effort-slider-knob'))
  assert.ok(source.includes('{transition:none}'))
})

test('prompt modes use a single acknowledged Remote write',()=>{
  assert.match(source,/writeHostState\(sessionId,patch\)/)
  assert.match(source,/acceptState\(payload\)/)
  assert.match(source,/patch:\{fast:false,enabled:false\}/)
  assert.match(source,/setError\(String\(cause/)
})
test('busy probe reads the real session snapshot instead of the removed turnOf helpers', () => {
  assert.match(source, /probe\.binding\(key\)/)
  assert.match(source, /face\.getSnapshot\(\)/)
  assert.match(source, /typeof snapshot\.running === 'boolean'\) return snapshot\.running/)
})

test('a stop picked mid-turn queues full native selection and prompt flags',()=>{
  assert.match(source,/pendingRef\.current=combined/)
  assert.match(source,/await sessionBusy\(\)/)
  assert.match(source,/await select\(job\.selection\)/)
  assert.match(source,/await writeHostState\(sessionId,patch\)/)
})
test('client only uses authenticated native Remote and no fetch route',()=>{
  assert.doesNotMatch(source,/fetch\(|\/effort-slider\/state/)
  assert.match(source,/ctx\.remote\.\$mount/)
})

test('Ultra and Fast retain animated particles and coordinate-based stops',()=>{
  assert.match(source,/slider-particles/)
  assert.doesNotMatch(source,/slider-dot/)
  assert.match(source,/const next = Number\.isFinite\(event\.clientX\) \? efforts\[nearest\(event\)\]\?\.id/)
})

test('thumb is decorative and pointer capture loss does not discard the gesture',()=>{
  assert.match(source,/slider-knob\{[^}]*pointer-events:none/)
  assert.match(source,/slider-rail\{[^}]*user-select:none[^}]*-webkit-app-region:no-drag/)
  assert.doesNotMatch(source,/onLostPointerCapture: discardDrag/)
  assert.match(source,/window\.addEventListener\?\.\(name,fn,true\)/)
  assert.match(source,/window\.removeEventListener\?\.\(name,fn,true\)/)
})

test('model affordance, Fast palette and native team row are visually coherent',()=>{
  assert.match(source,/model-name' }, modelName\), icon\('chevron', true\)/)
  assert.match(source,/trigger\.ultra \.dsh-codex-reasoning-effort-slider-trigger-bolt\{color:#9b48eb\}/)
  assert.match(source,/team-switch::after\{content:'';position:absolute;inset:0;/)
  assert.match(source,/popup\{[^}]*linear-gradient\(var\(--dsw-specific-menu,transparent\),var\(--dsw-specific-menu,transparent\)\),var\(--dsw-alias-bg-layer-2,#24262d\)/)
})
