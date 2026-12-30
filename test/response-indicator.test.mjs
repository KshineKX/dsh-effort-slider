import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../scripts/response-indicator.js', import.meta.url), 'utf8')
const bundle = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const ns = 'dsh-codex-reasoning-effort-slider'
const sessionId = 'session-a'
const active = phase => ({ enabled: true, record: { phase } })

function fixture() {
  const effects = []
  let state = null
  class Observer {
    constructor(callback) { this.callback = callback; effects.push(this) }
    disconnect() { this.target = null }
    observe(target) { this.target = target }
  }
  function notify(target, type = 'attributes', node) {
    for (const o of effects) if (o.target === target) {
      o.callback([{ type, addedNodes: node ? [node] : [], removedNodes: [] }])
    }
  }
  const scope = {
    id: sessionId,
    getAttribute(name) { assert.equal(name, 'data-conversation-session'); return this.id },
    querySelectorAll(selector) {
      assert.match(selector, /\[data-chat-flow\] > \[data-slot="conversation.chat.flow"\] > \[data-chat-running\]/)
      assert.match(selector, /:not\(\[hidden\],\[data-holding\],\[aria-hidden="true"\]\)/)
      return this.rows.filter(row => !row.holding)
    },
    rows: [],
  }
  function row(parent = scope) {
    const time = { matches: () => true, textContent: 'Deep diving for 3s ···' }
    const icon = { matches: () => true, nextElementSibling: time }
    const content = { firstElementChild: icon, children: [icon, time] }
    return {
      time, content, nodeType: 1, matches: () => true,
      closest(selector) { assert.equal(selector, '[data-conversation-content]'); return parent },
      querySelector(selector) { assert.match(selector, /span:last-child/); return content },
    }
  }
  const dock = {
    getAttribute(name) { assert.equal(name, 'data-dsh-persistent-response-dock'); return this.id ?? scope.id },
    closest(selector) { return selector === '[data-conversation-content]' ? scope : composer },
    nodeType: 1, matches: () => true,
  }
  const composer = {
    docks: [dock],
    querySelectorAll(selector) { assert.equal(selector, '[data-dsh-persistent-response-dock]'); return this.docks },
  }
  const ref = { current: { closest: selector => selector === '[data-composer-seat]' ? composer : scope } }
  const runtime = vm.runInNewContext(source + '\n({ responseTarget, responseClock, useResponseIndicator })', {
    MutationObserver: Observer,
    h: (type, props, ...children) => ({ type, props, children }),
    ReactDOM: { createPortal: (child, target) => ({child,target}) },
    useState: () => [state, next => {state = next}],
    useLayoutEffect(fn, deps) {
      if (!runtime.deps || deps.some((d,i)=>d!==runtime.deps[i])) {
        runtime.cleanup?.()
        runtime.cleanup = fn()
        runtime.deps = deps
      }
    },
    NS: ns,
  })
  function render(mode, id = sessionId) {
    // Simulate React's synchronous re-render after a layout effect.
    const call = () => runtime.useResponseIndicator(ref, id, mode, key => key)
    call()
    return call()
  }
  return { scope, row, render, notify, runtime, effects, dock, composer }
}

test('response indicator is built into the real picker and never replaces the host flow slot', () => {
  assert.ok(bundle.includes(source.trimEnd()))
  assert.ok(bundle.includes('useResponseIndicator(rootRef, sessionId, mode, t);'))
  assert.ok(bundle.includes("h('style', null, styles), responseIndicator,"))
  assert.ok(!bundle.includes("name: 'conversation.chat.flow'"))
  assert.match(bundle, /response-motion 2s linear infinite/)
  assert.match(bundle, /prefers-reduced-motion:reduce\)\{[^}]*response-sweep\{animation:none/)
})

test('only the owned visible running row can receive a portal', () => {
  const {scope, row, render, notify, effects, dock} = fixture()
  const working = active('working')
  assert.equal(render(working), null)
  const own = row()
  scope.rows = [row({}), own]
  notify(scope, 'childList', own)
  assert.equal(render(working).target, dock)
  assert.equal(render(working).child.children[1].target, own.content)
  own.holding = true
  notify(scope)
  assert.equal(render(working), null)
  own.holding = false
  notify(scope)
  assert.equal(render(working).target, dock)
  assert.equal(render(working).child.children[1].target, own.content)
  scope.rows.push(row())
  notify(scope)
  assert.equal(render(working), null, 'multiple candidates are ambiguous')
  scope.rows = [own]
  own.content.firstElementChild = null
  notify(scope)
  assert.equal(render(working), null, 'do not mount into unfamiliar markup')
  scope.rows = [row()]
  notify(scope)
  assert.ok(render(working))
  scope.id = 'session-b'
  notify(scope)
  assert.equal(render(working), null)
  assert.equal(render(working, 'session-b').child.children[1].target,scope.rows[0].content)
  assert.equal(render({enabled:false}), null)
  assert.ok(effects.every(o => !o.target), 'both observers are released')
})

test('working stroke animates, resting stays static, and elapsed text is driven by DSH', () => {
  const {scope, row, render, notify, runtime, effects} = fixture()
  const own = row()
  scope.rows = [own]
  const working = render(active('working')).child
  assert.equal(working.props['data-phase'], 'working')
  const [pill] = working.children
  const time = pill.children[2]
  assert.equal(time.children[0], '3s')
  assert.equal(pill.children[1].children[0], 'persistent_working')
  const [base, dash] = pill.children[0].children
  assert.equal(dash.props.d,base.props.d)
  assert.equal(dash.props.pathLength,100)
  assert.equal(dash.props.strokeDasharray,'22 78')
  own.time.textContent = '深度求索中，用时 2小时5分6秒 ···'
  notify(own.time, 'characterData')
  const resting = render(active('resting')).child
  assert.equal(resting.props['data-phase'],'resting')
  assert.equal(resting.children[0].children[1].children[0],'persistent_resting')
  assert.equal(resting.children[0].children[0].children[1],null)
  assert.equal(resting.children[0].children[2].children[0], '2小时5分6秒')
  assert.equal(runtime.responseClock('Deep diving for 12h 3m 4s ···'),'12h 3m 4s')
  assert.equal(runtime.responseClock('Deep diving'), '')
  runtime.cleanup()
  assert.ok(effects.every(o=>!o.target))
})

test('off, preflight, terminal, pending and failed states do not claim activity', () => {
  const {scope,row,render} = fixture()
  scope.rows=[row()]
  for (const inactive of [
    ...['armed','off','blocked','stopped','completed','limit'].map(active),
    { ...active('working'), enabled:false },
    { ...active('resting'), failed:true },
    { ...active('working'), pending:true },
  ]) {
    assert.ok(render(active('working')))
    assert.equal(render(inactive),null)
  }
})

test('the real input dock centers the pill in flow and keeps DSH clock and icon inside', () => {
  const {scope, row, render, composer, dock, notify} = fixture()
  scope.rows = [row()]
  composer.docks = []
  const working = active('working')
  assert.equal(render(working), null, 'missing dock leaves the native row untouched')
  dock.id = 'session-b'
  composer.docks = [dock]
  notify(scope)
  assert.equal(render(working), null, 'do not use the next session dock')
  dock.id = sessionId
  notify(scope)
  const indicator = render(working)
  assert.equal(indicator.target, dock)
  const pill = indicator.child.children[0]
  assert.equal(pill.props.className, ns + '-response-pill')
  assert.equal(pill.children[0].props.width,17.5)
  assert.equal(pill.children[2].children[0],'3s')
  assert.equal(indicator.child.children[1].child.props.hidden,true)
  assert.match(bundle,/height:37.5px;min-width:130.5px/)
  assert.match(bundle,/margin:0 auto max\(0px,calc\(8.5px - var\(--dsh-composer-stack-gap,6px\)\)\)/)
  assert.match(bundle,/persistent_working: '处理中'/)
  assert.match(bundle,/background:#262626;border-color:#313131/)
  assert.match(bundle,/stroke:#b48bf8/)
  composer.docks = [dock,dock]
  notify(scope)
  assert.equal(render(working), null)
  composer.docks = []
  notify(scope)
  assert.equal(render(working), null)
})

test('a running edge refreshes armed state only once without claiming activity before host confirmation', () => {
  const {scope, row, render, notify, composer, dock} = fixture()
  let reads = 0
  const mode = {...active('armed'),owner:{refresh(){reads++}}}
  composer.docks = []
  assert.equal(render(mode),null)
  scope.rows = [row()]
  notify(scope, 'childList', scope.rows[0])
  assert.equal(reads,0)
  composer.docks = [dock]
  notify(scope,'childList',dock)
  assert.equal(reads,1)
  assert.equal(render(mode),null)
  notify(scope)
  notify(scope.rows[0].time, 'characterData')
  assert.equal(reads,1)
  assert.equal(render(active('working')).target,dock)
})
