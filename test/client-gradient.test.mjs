import test from 'node:test'
import assert from 'node:assert/strict'
import { clientHarness } from './helpers/gesture-harness.mjs'

const ns = 'dsh-codex-reasoning-effort-slider'
const gradient = part => part('fill').props.style.backgroundImage
const rgb = hex => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16))
const stops = image => image.match(/#[\da-f]{6}/g).map(rgb)
const difference = (a, b) => Math.max(...stops(a).flat().map((v, i) => Math.abs(v - stops(b).flat()[i])))

async function slider({ effortIds = ['off', 'low', 'high', 'max'], width = 191, gap = 40, available = true } = {}) {
  let on = false, throttle = false
  const h = clientHarness({
    effort: 'high',
    effortIds,
    hostRemote({ body }) {
      if (body?.persistent !== undefined) on = body.persistent
      if (body?.enabled !== undefined) throttle = body.enabled
      return {
        ok: true, sessionId: 'session-a', pluginEnabled: true, enabled: throttle, fast: false,
        persistent: { available, enabled: on, phase: on ? 'armed' : 'off' },
      }
    },
  })
  const part = suffix => h.nodes().find(node => node.props?.className?.split(' ').includes(ns + '-' + suffix))
  await h.settle()
  const left = 213, min = left + 13, max = left + width - 13
  let captured
  const target = {
    getBoundingClientRect: () => ({ left, width }),
    focus() {},
    setPointerCapture(id) { captured = id },
  }
  h.rail().ref.current = target
  part('popup').props.ref.current = {
    querySelector: () => ({ getBoundingClientRect: () => ({ left: max + gap - 14, width: 28 }) }),
  }

  async function event(name, position) {
    const clientX = position <= 1 ? min + position * (max - min) : max + (position - 1) * gap
    h.rail()['onPointer' + name]({ pointerId: 7, clientX, currentTarget: target })
    await h.settle()
    assert.equal(captured, 7)
    return gradient(part)
  }
  return { h, part, event }
}

test('the real fill and label follow pointer motion even within a single native stop', async () => {
  const { event, h, part } = await slider()
  const at = []
  await event('Down', 0)
  assert.equal(h.rail().style['--' + ns + '-reveal'], 0)
  await event('Move', .125)
  assert.equal(h.rail().style['--' + ns + '-reveal'], .5)
  for (const [index, left, right, name] of [
    [1, '#34d399', '#22c55e', 'Low'], [2, '#60a5fa', '#3988f6', 'High'],
    [3, '#fbbf24', '#f97316', 'Max'], [4, '#3065de', '#5631d0', 'Ultra'],
  ]) {
    const color = await event('Move', index / 4)
    assert.deepEqual(stops(color)[0], rgb(left))
    assert.deepEqual(stops(color).at(-1), rgb(right))
    assert.equal(h.rail()['aria-valuetext'], name)
    at.push(color)
  }
  const quarter = await event('Move', .30)
  const label = part('heading').props.style.color
  const next = await event('Move', .32)
  assert.notEqual(label, part('heading').props.style.color)
  assert.equal(part('heading').props.style.color, part('trigger-effort').props.style.color)
  assert.notEqual(next, quarter)
  assert.equal(h.rail()['aria-valuetext'], 'Low')
  for (let i = 0; i < at.length - 1; ++i) {
    const middle = await event('Move', (i + 1.5) / 4)
    const a = stops(at[i]).flat(), b = stops(at[i + 1]).flat()
    for (const [k, channel] of stops(middle).flat().entries()) {
      assert.ok(Math.abs(channel - (a[k] + b[k]) / 2) <= .5)
    }
  }
  assert.equal(h.selections.length, 0)
  assert.equal(h.requests.some(r => r.method === 'write'), false)
})

test('there is no colour jump on either side of the label boundary for short and extended ladders', async () => {
  for (const effortIds of [
    ['low', 'high'], ['off', 'low', 'high', 'max'], ['low', 'medium', 'high', 'xhigh', 'max'],
  ]) {
    const { event, h } = await slider({ effortIds, width: 150, gap: 43 })
    const divisions = effortIds.length - 1 + Number(effortIds.includes('max'))
    await event('Down', 0)
    for (let i = 0; i < divisions; ++i) {
      const before = await event('Move', (i + .499) / divisions)
      const label = h.rail()['aria-valuetext']
      const after = await event('Move', (i + .501) / divisions)
      assert.notEqual(label, h.rail()['aria-valuetext'])
      assert.ok(difference(before, after) <= 1)
      const stop = (i + 1) / divisions
      assert.ok(difference(await event('Move', stop - .0001), await event('Move', stop + .0001)) <= 1)
    }
    await event('Cancel', 1)
    assert.equal(h.selections.length, 0)
    assert.equal(h.rail()['aria-valuetext'], 'High')
    assert.equal(h.rail()['data-color-tail'], 0)
  }
})

test('a quick sweep through the ∞ gap previews its gradient, then falls back to Ultra', async () => {
  const { event, h, part } = await slider()
  const ultra = await event('Down', 1)
  const middle = await event('Move', 1.5)
  assert.equal(h.rail()['data-color-tail'], .5)
  assert.equal(h.rail()['data-color-t'], 1)
  const final = await event('Move', 2)
  assert.equal(final, 'linear-gradient(90deg,#473267 0%,#7857a8 32%,#8963c0 46%,#8a5dc7 63%,#885bcb 74%,#8056bd 85%,#7450a5 100%)')
  assert.ok(difference(ultra, middle) > 20 && difference(middle, final) > 20)
  assert.equal(await event('Move', 3), final)
  assert.equal(h.rail()['aria-valuetext'], 'Ultra')
  await h.click('persistent')
  assert.equal(part('persistent').props['aria-pressed'], false)
  await event('Up', 2)
  assert.equal(h.rail()['data-color-tail'], 0)
  assert.equal(gradient(part), ultra)
  assert.equal(h.rail()['aria-valuetext'], 'Ultra')
  assert.equal(h.selections[0].reasoningEffort, 'max')
  assert.equal(h.requests.some(r => r.body?.persistent !== undefined), false)
  await h.click('persistent')
  assert.equal(part('persistent').props['aria-pressed'], true)
  assert.equal(h.rail()['aria-disabled'], true)
  await event('Down', 0)
  assert.equal(h.rail()['data-color-tail'], 0)
  assert.equal(h.selections.length, 1)
})

test('without a compatible host the colour preview stops at the last effort', async () => {
  const { event, h } = await slider({ available: false })
  const last = await event('Down', 1)
  assert.equal(await event('Move', 2), last)
  assert.equal(h.rail()['data-color-tail'], 0)
})

test('unknown native stops interpolate without changing their wire id or arming Ultra', async () => {
  const {event,h}=await slider({effortIds:['high','vendor-specific','ultra','max']})
  await event('Down', .24)
  await event('Up', .25)
  assert.equal(h.selections.at(-1).reasoningEffort,'vendor-specific')
  assert.equal(h.requests.at(-1).body.enabled,false)
  await event('Down', .49)
  await event('Up', .5)
  assert.equal(h.selections.at(-1).reasoningEffort,'ultra')
  assert.equal(h.requests.at(-1).body.enabled,false)
  await event('Down', .99)
  await event('Up', 1)
  assert.equal(h.selections.at(-1).reasoningEffort,'max')
  assert.equal(h.requests.at(-1).body.enabled,true)
  assert.equal(h.requests.at(-1).body.selection.reasoningEffort,'max')
  h.unmount()
})
