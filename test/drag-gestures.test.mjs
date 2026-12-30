import test from 'node:test'
import assert from 'node:assert/strict'
import { clientHarness } from './helpers/gesture-harness.mjs'

const ns = 'dsh-codex-reasoning-effort-slider'
const left = 213, width = 191, pad = 13
const off = left + pad, ultra = left + width - pad
const high = (off + ultra) / 2, infinity = ultra + 40
const a = 'session-a', b = 'session-b'
const transform = (enabled, phase = enabled ? 'armed' : 'off') => ({
  enabled, phase, available: true, checks: 0, status: '', wakeAt: null, reason: null,
})

// A DOM-sized rail and button with independent pointer capture. Read handlers
// from the latest registered component tree, just as the browser does on rerender.
async function picker({ active = false, effort = 'high', throttle = false, available = true, locked = false } = {}) {
  const records = new Map([
    [a, { enabled: throttle, fast: false, persistent: { ...transform(active), available } }],
    [b, { enabled: false, fast: false, persistent: transform(false) }],
  ])
  let pause, reject, mismatch
  const h = clientHarness({
    effort, effortIds: ['off', 'low', 'high', 'max'], initialProps: { locked },
    async hostRemote({ sessionId, body }) {
      const host = records.get(sessionId)
      if (typeof body?.persistent === 'boolean') {
        if (reject) return { ok: false, error: reject }
        if (!mismatch) host.persistent = transform(body.persistent, body.persistent ? 'armed' : 'stopped')
      } else if (body) {
        if (typeof body.enabled === 'boolean') host.enabled = body.enabled
        if (typeof body.fast === 'boolean') host.fast = body.fast
      }
      const reply = structuredClone({ ok: true, sessionId, pluginEnabled: true, ...host })
      if (body?.persistent !== undefined && pause) await pause
      return reply
    },
  })
  const part = key => h.nodes().find(node => node.props.className?.split(' ').includes(ns + '-' + key))
  const button = () => part('persistent').props
  const rail = () => h.rail()
  const writes = () => h.requests.filter(r => r.method === 'write').map(r => r.body)
  const changes = () => writes().filter(body => typeof body.persistent === 'boolean')
  const selected = () => h.selections.map(x => x.reasoningEffort)
  const host = records.get(a)
  await h.settle()
  await h.click('trigger')
  const target = (x, w) => {
    const captured = new Set()
    return {
      getBoundingClientRect: () => ({ left: x, right: x + w, width: w, top: 100, bottom: 128, height: 28 }),
      setPointerCapture(id) { captured.add(id) },
      hasPointerCapture(id) { return captured.has(id) },
      releasePointerCapture(id) { captured.delete(id) },
      focus() {},
    }
  }
  const railElement = target(left, width), buttonElement = target(infinity - 14, 28)
  rail().ref.current = railElement
  part('popup').props.ref.current = { querySelector: query => query.endsWith('-rail') ? railElement : buttonElement }
  function event(target, x, id = 7) {
    return { pointerId: id, clientX: x, clientY: 114, pointerType: 'mouse', isPrimary: true, button: 0,
      currentTarget: target, target, preventDefault() {}, stopPropagation() {} }
  }
  const send = (props, target) => async (kind, x, id) => {
    const callback = kind === 'Lost' ? 'onLostPointerCapture' : 'onPointer' + kind
    assert.equal(typeof props()[callback], 'function', 'missing ' + callback)
    props()[callback](event(target, x, id))
    await h.settle()
  }
  const track = send(rail, railElement), knob = send(button, buttonElement)
  async function click(x = infinity) {
    button().onClick({ ...event(buttonElement, x), detail: 1 })
    await h.settle()
  }
  const right = async () => { await track('Down', ultra); await track('Move', infinity) }
  const back = async (x = ultra) => { await knob('Down', infinity); await knob('Move', x) }
  return {
    h, part, button, host, track, knob, click, right, back, writes, changes, selected,
    refuse() { reject = 'agent-busy' },
    mismatch() { mismatch = true },
    delay() {
      let resolve
      pause = new Promise(r => { resolve = r })
      return async () => { pause = null; resolve(); await h.settle() }
    },
  }
}

test('holding at ∞ for one second arms once without changing the existing Ultra selection', async () => {
  const p = await picker({ effort: 'max', throttle: true })
  assert.equal(p.h.rail()['aria-valuetext'], 'Ultra')
  await p.right()
  await p.h.expire(999)
  assert.deepEqual(p.writes(), [])
  assert.equal(p.button()['aria-pressed'], false)
  const release = p.delay()
  await p.h.expire(1000)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: true }])
  assert.equal(p.button()['aria-pressed'], false, 'wait for host acknowledgement')
  assert.equal(p.button()['aria-busy'], true)
  await p.track('Up', infinity)
  await p.h.expire(1000)
  await release()
  assert.equal(p.button()['aria-pressed'], true)
  assert.equal(p.h.rail()['aria-disabled'], true)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: true }])
  assert.deepEqual(p.selected(), [])
  assert.equal(p.host.enabled, true)
})

test('a full dwell that resolves before pointerup does not commit a second selection on release', async () => {
  const p = await picker()
  await p.right()
  await p.h.expire(1000)
  assert.equal(p.button()['aria-pressed'], true)
  await p.track('Up', infinity)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: true }])
  assert.deepEqual(p.selected(), [])
})

test('early release lands on Ultra without a delayed Persistent write', async () => {
  const p = await picker()
  await p.right()
  await p.h.expire(999)
  await p.track('Up', infinity)
  await p.h.expire(1000)
  assert.equal(p.button()['aria-pressed'], false)
  assert.deepEqual(p.changes(), [])
  assert.deepEqual(p.selected(), ['max'])
  assert.equal(p.h.rail()['aria-valuetext'], 'Ultra')
  assert.equal(p.host.enabled, true)
})

test('the gap is a preview and leaving the button breaks the dwell before a fresh entry', async () => {
  const p = await picker()
  await p.track('Down', ultra)
  await p.track('Move', ultra + 12)
  await p.h.expire(1000)
  assert.deepEqual(p.writes(), [])
  await p.track('Move', infinity)
  await p.track('Move', ultra)
  await p.h.expire(1000)
  assert.deepEqual(p.writes(), [])
  await p.track('Move', infinity)
  await p.h.expire(1000)
  assert.deepEqual(p.changes(), [{ sessionId: a, persistent: true }])
  assert.equal(p.button()['aria-pressed'], true)
})

test('another pointer cannot start the timer or release the captured rail', async () => {
  const p = await picker()
  await p.track('Down', ultra)
  await p.track('Move', infinity, 8)
  await p.h.expire(1000)
  assert.deepEqual(p.writes(), [])
  await p.track('Move', infinity)
  await p.track('Up', infinity, 8)
  assert.deepEqual(p.writes(), [])
  assert.deepEqual(p.selected(), [])
  await p.h.expire(1000)
  assert.equal(p.button()['aria-pressed'], true)
  assert.deepEqual(p.changes(), [{ sessionId: a, persistent: true }])
})

test('cancel, lost capture, closing and unmount all disarm the rightward timer', async () => {
  for (const action of ['Cancel', 'Lost', 'close', 'unmount']) {
    const p = await picker()
    await p.right()
    if (action === 'close') await p.h.click('trigger')
    else if (action === 'unmount') p.h.unmount()
    else await p.track(action, infinity)
    await p.h.expire(1000)
    assert.deepEqual(p.writes(), [], action)
    assert.deepEqual(p.selected(), [], action)
  }
})

test('the gesture cannot arm an incompatible or locked host', async () => {
  for (const opts of [{ available: false }, { locked: true }]) {
    const p = await picker(opts)
    await p.right()
    await p.h.expire(1000)
    assert.deepEqual(p.writes(), [])
    assert.deepEqual(p.selected(), [])
  }
})

test('session switch during a dwell cancels the old timer, including the late release', async () => {
  const p = await picker()
  await p.right()
  await p.h.rerender({ sessionId: b })
  await p.h.expire(1000)
  await p.track('Up', infinity)
  assert.deepEqual(p.writes(), [])
  assert.deepEqual(p.selected(), [])
  assert.equal(p.button()['aria-pressed'], false)
})

test('left drag previews Ultra and usage warning without touching authority until release', async () => {
  const p = await picker({ active: true })
  await p.back()
  assert.equal(p.part('heading').children[0], 'Ultra')
  const activeWarning = p.part('persistent-status')?.children[0] ||
    (p.part('popup').props.className.split(' ').includes('message') && p.part('warning').children[0].children[0])
  assert.match(String(activeWarning), /^(warning|persistentWarning)$/)
  assert.equal(p.h.nodes().filter(n => ['dialog', 'alertdialog'].includes(n.props.role)).length, 1,
    'the existing picker is the only dialog')
  assert.equal(p.h.alerts().length, 0)
  const labels = p.h.nodes().filter(n => n.type !== 'style').flatMap(n => n.children).filter(value => typeof value === 'string').join(' ')
  assert.doesNotMatch(labels, /权限|授权|permission|approval|authorize/i)
  assert.equal(p.button()['aria-pressed'], true)
  assert.equal(p.host.persistent.enabled, true)
  assert.deepEqual(p.writes(), [])
  assert.deepEqual(p.selected(), [])
  const release = p.delay()
  await p.knob('Up', ultra)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: false }])
  assert.deepEqual(p.selected(), [])
  assert.equal(p.button()['aria-pressed'], true)
  await release()
  assert.deepEqual(p.selected(), ['max'])
  assert.equal(p.host.enabled, true)
  assert.equal(p.h.rail()['aria-valuetext'], 'Ultra')
  assert.equal(p.button()['aria-pressed'], false)
  await p.click(ultra)
  await p.h.expire(1000)
  assert.deepEqual(p.changes(), [{ sessionId: a, persistent: false }], 'ignore the browser click following a drag')
})

test('leftward cancellation and lost capture restore Persistent without writes', async () => {
  for (const action of ['Cancel', 'Lost']) {
    const p = await picker({ active: true })
    await p.back()
    await p.knob(action, ultra)
    await p.knob('Up', ultra)
    await p.h.expire(1000)
    assert.equal(p.button()['aria-pressed'], true)
    assert.equal(p.part('heading').children[0], 'persistent')
    assert.deepEqual(p.selected(), [])
    assert.deepEqual(p.writes(), [])
  }
})

test('a still button uses the ordinary click path exactly once', async () => {
  const p = await picker({ active: true })
  await p.knob('Down', infinity)
  await p.knob('Up', infinity)
  assert.deepEqual(p.writes(), [])
  await p.click()
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: false }])
  assert.deepEqual(p.selected(), [])
  assert.equal(p.h.rail()['aria-valuetext'], 'High')
})

test('a different pointer cannot commit a left drag or replace its target', async () => {
  const p = await picker({ active: true })
  await p.back()
  await p.knob('Move', off, 11)
  await p.knob('Up', off, 11)
  assert.deepEqual(p.writes(), [])
  assert.equal(p.part('heading').children[0], 'Ultra')
  await p.knob('Up', ultra)
  assert.deepEqual(p.selected(), ['max'])
  assert.equal(p.host.enabled, true)
})

test('a rejected or unconfirmed stop never commits an effort or replays a synthetic click', async () => {
  for (const kind of ['refuse', 'mismatch']) {
    const p = await picker({ active: true })
    p[kind]()
    await p.back()
    await p.knob('Up', ultra)
    await p.click(ultra)
    await p.h.tick()
    assert.equal(p.button()['aria-pressed'], true)
    assert.deepEqual(p.selected(), [])
    assert.deepEqual(p.writes(), [{ sessionId: a, persistent: false }])
    assert.equal(p.host.enabled, false)
  }
})

test('session switch before or after a stop request cannot apply the old target to another chat', async () => {
  for (const waitForWrite of [false, true]) {
    const p = await picker({ active: true })
    const release = p.delay()
    await p.back()
    if (waitForWrite) await p.knob('Up', ultra)
    await p.h.rerender({ sessionId: b })
    if (!waitForWrite) await p.knob('Up', ultra)
    await release()
    await p.h.tick()
    assert.deepEqual(p.writes(), waitForWrite ? [{ sessionId: a, persistent: false }] : [])
    assert.deepEqual(p.selected(), [])
    assert.equal(p.button()['aria-pressed'], false)
    assert.equal(p.h.rail()['aria-valuetext'], 'High')
  }
})

test('rejected activation does not change effort or auto-retry when the pointer is released', async () => {
  const p = await picker()
  p.refuse()
  await p.right()
  await p.h.expire(1000)
  await p.track('Up', infinity)
  assert.equal(p.button()['aria-pressed'], false)
  assert.equal(p.h.alerts().length, 1)
  await p.h.tick()
  await p.h.expire(1000)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: true }])
  assert.deepEqual(p.selected(), [])
  assert.equal(p.h.rail()['aria-valuetext'], 'High')
})

test('a late acknowledgement of a completed dwell cannot lock the next chat', async () => {
  const p = await picker()
  const release = p.delay()
  await p.right()
  await p.h.expire(1000)
  await p.h.rerender({ sessionId: b })
  await release()
  await p.track('Up', infinity)
  assert.equal(p.button()['aria-pressed'], false)
  assert.equal(p.h.rail()['aria-disabled'], false)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: true }])
  assert.deepEqual(p.selected(), [])
})

test('dragging back over Ultra to a native stop commits only that last stop', async () => {
  const p = await picker({ active: true })
  await p.back()
  await p.knob('Move', high)
  await p.knob('Move', off)
  assert.deepEqual(p.writes(), [])
  assert.deepEqual(p.selected(), [])
  const release = p.delay()
  await p.knob('Up', off)
  await p.click(off)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: false }])
  assert.deepEqual(p.selected(), [])
  await release()
  assert.deepEqual(p.selected(), ['off'])
  assert.equal(p.h.rail()['aria-valuetext'], 'Off')
  // PR #2 clears Ultra after committing the native route.
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: false }, {sessionId:a, enabled:false}])
})

for (const active of [true, false]) {
  test('a stationary ∞ press starting in ' + (active ? 'an active' : 'an inactive') + ' session cannot toggle a replacement session', async () => {
    const p = await picker({ active })
    await p.knob('Down', infinity)
    await p.h.rerender({ sessionId: b })
    await p.knob('Up', infinity)
    await p.click()
    assert.deepEqual(p.writes(), [], 'the synthetic click belongs to the original session')
    assert.deepEqual(p.selected(), [])
    assert.equal(p.button()['aria-pressed'], false)
    // The next deliberate click in B must still work.
    await p.knob('Down', infinity)
    await p.knob('Up', infinity)
    await p.click()
    assert.deepEqual(p.writes(), [{ sessionId: b, persistent: true }])
    assert.equal(p.button()['aria-pressed'], true)
  })
}

test('external effort changes cancel the current preview and the pending ∞ dwell', async () => {
  const p = await picker()
  await p.right()
  p.h.snapshot.current.reasoningEffort = 'low'
  await p.h.rerender()
  await p.h.expire(1000)
  await p.track('Up', infinity)
  assert.deepEqual(p.writes(), [])
  assert.deepEqual(p.selected(), [])
  assert.equal(p.h.rail()['aria-valuetext'], 'Low')
  assert.equal(p.h.rail()['data-effort'], 'low')
  assert.equal(p.part('heading').children[0], 'Low')
  assert.equal(p.h.rail()['data-color-tail'], 0)
})

test('a native selection that fails after a session switch never schedules a retry for the old agent', async () => {
  const p = await picker({ active: true })
  const attempts = []
  let fail
  const paused = new Promise((_, reject) => { fail = reject })
  await p.h.rerender({
    async select(next) {
      attempts.push([a, next.reasoningEffort])
      return paused
    },
  })
  await p.back(off)
  await p.knob('Up', off)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: false }])
  assert.deepEqual(attempts, [[a, 'off']], 'the original native selection must already be in flight')
  await p.h.rerender({
    sessionId: b,
    async select(next) {
      attempts.push([b, next.reasoningEffort])
      return { ok: true }
    },
  })
  fail(new Error('Failed to fetch'))
  await p.h.settle()
  await p.h.tick()
  await p.h.tick()
  assert.deepEqual(attempts, [[a, 'off']])
  assert.equal(p.h.timers, 0)
  assert.equal(p.h.alerts().length, 0)
  assert.equal(p.h.rail()['aria-valuetext'], 'High')
  assert.equal(p.h.rail()['aria-disabled'], false)
  assert.deepEqual(p.writes(), [{ sessionId: a, persistent: false }])
})
