import assert from 'node:assert/strict'
import test from 'node:test'
import { clientHarness } from './helpers/gesture-harness.mjs'

const off = { enabled: false, available: true, phase: 'off', checks: 0, wakeAt: null, status: '', reason: null }

function fixture({ record = off, initialProps, ...options } = {}) {
  const host = { enabled: false, fast: false, pluginEnabled: true, persistent: { ...record } }
  const pauses = new Map()
  const h = clientHarness({
    ...options,
    initialProps,
    async hostRemote({ sessionId, method, body }) {
      if (body?.persistent !== undefined) {
        if (host.reject) return { ok: false, error: host.reject }
        if (!host.unchanged) {
          host.persistent = { ...off, enabled: body.persistent, phase: body.persistent ? 'armed' : 'stopped', reason: body.persistent ? null : 'disabled' }
        }
      } else if (body) Object.assign(host, body)
      const payload = structuredClone({ ok: true, sessionId, ...host })
      if (pauses.has(method)) {
        const pause = pauses.get(method)
        pauses.delete(method)
        await pause
      }
      return payload
    },
  })
  const part = name => h.nodes().find(n => n.props.className?.split(' ').includes('dsh-codex-reasoning-effort-slider-' + name))
  return {
    h, host, part, button: () => part('persistent').props,
    requests: () => h.requests.filter(r => typeof r.body?.persistent === 'boolean'),
    pause(method) {
      let release
      pauses.set(method, new Promise(resolve => { release = resolve }))
      return async () => { release(); await h.settle() }
    },
  }
}

test('∞ waits for the matching host confirmation and sends no synthetic effort', async () => {
  const { h, button, part, requests, pause } = fixture({ effort: 'high' })
  await h.settle()
  assert.equal(button()['aria-pressed'], false)
  assert.equal(h.requests.length, 1)
  const release = pause('write')
  await h.click('persistent')
  assert.equal(button()['aria-pressed'], false)
  assert.equal(button()['aria-busy'], true)
  assert.equal(h.rail()['aria-disabled'], true)
  await h.click('persistent')
  assert.equal(requests().length, 1)
  await release()
  assert.deepEqual(requests()[0].body, { sessionId: 'session-a', persistent: true })
  assert.equal(button()['aria-pressed'], true)
  assert.equal(part('popup').props['data-phase'], 'armed')
  assert.equal(part('popup').props['data-warning'], true)
  assert.equal(part('trigger').props['data-persistent'], 'on')
  assert.equal(part('persistent-status').children[0], 'persistentWarning')
  await h.expire(1600)
  assert.equal(part('persistent-status'), undefined)
  assert.equal(part('model-name').children[0], 'Model')
  assert.equal(h.timers, 1)
  await h.key('Home')
  await h.key('End')
  await h.click('fast')
  await h.click('reset')
  assert.equal(part('model-link').props.disabled, true)
  assert.equal(part('fast').props.disabled, false)
  assert.equal(h.fastPressed(), true)
  assert.equal(part('trigger-bolt').type, 'svg')
  assert.equal(part('persistent').props['aria-pressed'], true)
  assert.equal(part('reset').props.disabled, true)
  assert.equal(h.selections.length, 0)
  assert.deepEqual(h.requests.filter(r => r.body).map(r => r.body), [
    { sessionId: 'session-a', persistent: true }, { sessionId: 'session-a', fast: true },
  ])
  await h.click('persistent')
  assert.equal(h.rail()['aria-valuetext'], 'High')
  assert.equal(h.timers, 0)
  assert.equal(button()['aria-pressed'], false)
  assert.equal(requests()[1].body.persistent, false)
  assert.equal(part('persistent-status'), undefined, 'manual disable restores the model name immediately')
})

test('a resting task remains stoppable during a locked turn, including after reopening the picker', async () => {
  const { h, part, button, requests } = fixture({
    record: { ...off, enabled: true, phase: 'resting', wakeAt: 200000, status: 'Review again' },
    initialProps: { locked: true },
  })
  await h.settle()
  assert.equal(part('trigger').props.disabled, false)
  await h.click('trigger')
  assert.match(part('persistent-status').children[0], /^persistent_resting · [0-9:]+$/)
  assert.equal(part('trigger').props.title, undefined)
  assert.equal(part('model-link').props.title, part('trigger').props.title)
  assert.equal(button()['aria-disabled'], false)
  assert.equal(part('popup').props['data-warning'], false)
  await h.click('persistent')
  assert.deepEqual(requests()[0].body, { sessionId: 'session-a', persistent: false })
  assert.equal(h.timers, 0)
  assert.equal(button()['aria-disabled'], true)
})

test('active host status refreshes by read only and releases the UI on terminal statuses', async () => {
  for (const phase of ['blocked', 'limit', 'stopped', 'completed']) {
    const { h, part, host, requests } = fixture({ record: { ...off, phase: 'working', enabled: true } })
    await h.settle()
    host.persistent = { ...off, enabled: true, phase: 'resting' }
    await h.tick()
    assert.equal(part('popup').props['data-phase'], 'resting')
    host.persistent = { ...off, phase, status: 'Checkpoint reached' }
    await h.tick()
    assert.equal(part('popup').props['data-phase'], phase)
    assert.equal(part('popup').props['data-persistent'], 'off')
    assert.equal(part('persistent-status').children[0], 'persistent_' + phase)
    await h.expire(2400)
    assert.equal(part('persistent-status'), undefined)
    assert.equal(part('model-name').children[0], 'Model')
    assert.equal(part('trigger').props.title, undefined)
    await h.click('trigger')
    assert.equal(part('persistent-status'), undefined)
    assert.equal(h.rail()['aria-disabled'], false)
    assert.equal(h.timers, 0)
    assert.equal(requests().length, 0)
  }
})

test('older, missing, disabled and subagent hosts cannot be armed locally', async () => {
  for (const props of [{ sessionId: '' }, { available: false }, { sessionId: undefined }, { locked: true }]) {
    const { h, button, requests } = fixture({ initialProps: props })
    await h.click('persistent')
    assert.equal(button()['aria-disabled'], true)
    assert.equal(button()['aria-pressed'], false)
    assert.equal(requests().length, 0)
  }
  for (const change of [{ persistent: undefined }, { persistent: { ...off, available: false } }, { pluginEnabled: false }, { sessionId: 'wrong' }]) {
    const { h, host, button, requests } = fixture()
    Object.assign(host, change)
    await h.click('persistent')
    assert.equal(button()['aria-disabled'], true)
    assert.equal(button()['aria-pressed'], false)
    assert.equal(requests().length, 0)
  }
})

test('rejected or mismatched writes are surfaced and reconciled without retrying write', async () => {
  for (const key of ['reject', 'unchanged']) {
    const { h, host, button, requests } = fixture()
    host[key] = true
    await h.click('persistent')
    assert.equal(h.alerts().length, 1)
    assert.equal(button()['aria-pressed'], false)
    await h.tick()
    assert.equal(h.alerts().length, 0)
    assert.equal(requests().length, 1)
  }
})

test('an older status read cannot restore the lock after an acknowledged stop', async () => {
  const { h, pause, button } = fixture()
  await h.click('persistent')
  const release = pause('read')
  await h.tick()
  await h.click('persistent')
  await release()
  assert.equal(button()['aria-pressed'], false)
  assert.equal(h.timers, 0)
})

test('a late switch response cannot move the next chat into Persistent mode', async () => {
  const { h, pause, host, button, part } = fixture()
  const release = pause('write')
  await h.click('persistent')
  host.persistent = off
  await h.rerender({ sessionId: 'session-b' })
  await release()
  assert.equal(button()['aria-pressed'], false)
  assert.equal(part('popup').props['data-phase'], 'off')
  assert.equal(h.timers, 0)
})

test('opening and closing Persistent preserves existing Fast and Ultra choices without rewriting either', async () => {
  const { h, host } = fixture()
  host.enabled = host.fast = true
  await h.settle()
  assert.equal(h.rail()['aria-valuetext'], 'Ultra')
  assert.equal(h.fastPressed(), true)
  await h.click('persistent')
  assert.equal(h.fastPressed(), true)
  await h.click('persistent')
  assert.equal(h.rail()['aria-valuetext'], 'Ultra')
  assert.equal(h.fastPressed(), true)
  assert.equal(h.requests.filter(request => request.body && !('persistent' in request.body)).length, 0)
})

test('unmount drops refresh timers while leaving the host in charge of the task', async () => {
  const { h, requests, host } = fixture()
  await h.click('persistent')
  h.unmount()
  assert.equal(h.timers, 0)
  assert.equal(host.persistent.enabled, true)
  assert.equal(requests().length, 1)
})

test('a busy host explains why the new task must be armed later', async () => {
  const { h, host, button, requests } = fixture()
  host.reject = 'agent-busy'
  await h.click('persistent')
  assert.equal(button()['aria-pressed'], false)
  assert.equal(h.alerts()[0].children[0], 'persistentBusy')
  host.reject = false
  await h.tick()
  assert.equal(requests().length, 1)
  await h.click('persistent')
  assert.equal(button()['aria-pressed'], true)
})

test('a queued model change has priority over starting Persistent', async () => {
  const { h, button, requests } = fixture()
  h.setBusy(true)
  await h.key('Home')
  await h.click('persistent')
  assert.equal(requests().length, 0)
  assert.equal(button()['aria-disabled'], true)
  h.setBusy(false)
  await h.tick()
  assert.equal(h.selections[0].reasoningEffort, 'off')
  assert.equal(button()['aria-disabled'], false)
})

test('an earlier session read may not arm or disable the current chat', async () => {
  const { h, pause, host, button } = fixture({ record: { ...off, phase: 'working', enabled: true } })
  const release = pause('read')
  await h.settle()
  host.persistent = off
  await h.rerender({ sessionId: 'session-b' })
  await release()
  assert.equal(button()['aria-pressed'], false)
  assert.equal(button()['aria-disabled'], false)
  assert.equal(h.timers, 0)
})


test('Fast remains independent during work and rest with a compact tooltip', async () => {
  for (const phase of ['armed','working','resting']) {
    const { h, host, part } = fixture({
      record: { ...off, enabled: true, phase, status: 'do not leak verbose details' },
      initialProps: { locked: phase !== 'armed' },
    })
    await h.settle()
    assert.equal(part('trigger').props.title, undefined)
    assert.equal(part('model-link').props.title, undefined)
    assert.equal(part('persistent').props.title, undefined)
    assert.equal(part('fast').props.disabled, false)
    assert.deepEqual(Array.from(part('tooltip').children), ['fast'])
    for (const expected of [true, false]) {
      await h.click('fast')
      assert.equal(host.fast, expected)
      assert.equal(h.fastPressed(), expected)
      assert.equal(!!part('trigger-bolt'), expected)
      assert.equal(host.persistent.phase, phase)
      assert.equal(part('persistent').props['aria-pressed'], true)
      assert.equal(h.rail()['aria-disabled'], true)
    }
    assert.equal(h.selections.length, 0)
    assert.equal(h.requests.filter(r => r.body?.persistent !== undefined).length, 0)
    h.unmount()
  }
})
