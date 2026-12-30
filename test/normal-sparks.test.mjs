import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { clientHarness } from './helpers/gesture-harness.mjs'

const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const ns = 'dsh-codex-reasoning-effort-slider'
const trackOf = harness => harness.nodes().find(n => n.props.className === ns + '-sparks-track')

// Run the actual built effect with a virtual compositor clock. Observe the
// browser calls and the actual canvas dimensions emitted by the React picker.
async function fixture({ legacy = false } = {}) {
  const h = clientHarness({ effort: 'low' })
  await h.settle()
  await h.click('fast')
  const markup = trackOf(h)
  const rates = [], durations = [], frames = new Map()
  let frame = 0, lookups = 0, burstClears = 0
  const animation = {
    animationName: ns + '-sparkdrift',
    playState: 'running',
    updatePlaybackRate(value) { rates.push(value) },
  }
  const track = {
    getAnimations: legacy ? undefined : () => { ++lookups; return [animation] },
    style: { setProperty(key, value) { durations.push([key, value]) } },
    children: markup.children.map(({ props }) => {
      const dots = []
      const ctx = {
        clearRect() {}, beginPath() {}, fill() {},
        arc(x, y, radius) { dots.push({ x, y, radius }) },
      }
      return { ...props, dots, getContext() { return ctx } }
    }),
  }
  const current = { effort: 'low', fast: true, open: true, position: .25 }
  const helpers = source.slice(source.indexOf('    const sparkTileWidth'), source.indexOf('    function icon(name'))
  const body = source.slice(source.indexOf('        let frame = 0, bursting = false;'), source.indexOf('      }, [efforts.length, pane, present, activeRail]'))
  const clean = vm.runInNewContext(helpers + '\n(() => {' + body + '})()', {
    NS: ns,
    latest: { current },
    motion: { current: { changedAt: 0, speed: 0, target: 0, from: 0, burst: 0 } },
    trackRef: { current: track },
    burstRef: { current: { getContext() { return { clearRect() { burstClears++ } } } } },
    requestAnimationFrame(fn) { frames.set(++frame, fn); return frame },
    cancelAnimationFrame(id) { frames.delete(id) },
  })
  function tick(ms) {
    assert.equal(frames.size, 1)
    const next = [...frames.values()][0]
    frames.clear()
    next(ms)
  }
  return { h, markup, current, track, rates, durations, tick, clean, frames,
    lookups: () => lookups, burstClears: () => burstClears }
}

test('ordinary Fast, Max and Ultra keep square pixel scales and clip two equal tiles across 240 pointer steps', async () => {
  const f = await fixture()
  const { h, current, track } = f
  assert.match(source, /-sparks\{[^}]*overflow:hidden/)
  assert.match(source, /-particles\{display:block;flex:none;max-width:none\}/)
  assert.equal(track.children.length, 2)
  assert.deepEqual(track.children[0].dots, track.children[1].dots)
  assert.equal(track.children[0].dots.length, 20)
  const target = {
    getBoundingClientRect: () => ({ left: 0, width: 191 }),
    focus() {}, setPointerCapture() {},
  }
  h.rail().ref.current = target
  const labels = new Set()
  for (let i = 0; i <= 240; i++) {
    const at = i <= 120 ? i / 120 : (240 - i) / 120
    h.rail()[i ? 'onPointerMove' : 'onPointerDown']({ pointerId: 1, clientX: 13 + 165 * at, currentTarget: target })
    await h.settle()
    current.position = h.rail()['data-color-t']
    current.effort = h.rail()['data-effort']
    current.ultra = current.effort === 'ultra'
    labels.add(current.effort)
    f.tick(1 + i * 1000 / 120)
    const strip = trackOf(h)
    assert.equal(strip.props.style.width, 480)
    assert.equal(strip.props.style.height, 24)
    for (const tile of strip.children) {
      const { width, height, style } = tile.props
      assert.equal(style.width * 2, strip.props.style.width)
      assert.ok(style.width >= 26 + current.position * 165)
      assert.equal(style.width / width, style.height / height)
      assert.equal(style.width / width, .5)
    }
  }
  assert.deepEqual([...labels], ['off', 'low', 'high', 'max', 'ultra'])
  assert.equal(track.children[0].dots.length, 20, 'pointer movement never repaints the sprite')
  assert.equal(f.lookups(), 1, 'cache the CSS animation rather than forcing style reads on pointer movement')
  assert.equal(f.burstClears(), 0, 'no blank burst canvas redraws')
  assert.equal(f.durations.length, 0, 'the compositor timeline remains untouched')
  f.clean()
  assert.equal(f.frames.size, 0)
  h.unmount()
})

test('Fast speeds are independent of the visible width and settle across Max and Ultra changes', async () => {
  const f = await fixture()
  let clock = 1
  for (const [effort, fast, expected] of [
    ['low', true, 21.6], ['high', true, 54], ['max', false, 68], ['max', true, 95],
    ['ultra', false, 68], ['ultra', true, 118], ['high', false, 0],
  ]) {
    Object.assign(f.current, { effort, fast, ultra: effort === 'ultra' })
    f.tick(clock)
    f.tick(clock += 1300)
    const pixelsPerSecond = f.rates.at(-1) * 240 / 2.75
    assert.ok(Math.abs(pixelsPerSecond - expected) < 1e-6)
    const updates = f.rates.length
    for (const position of [0, .1, .2, .35, .62, .89, 1]) {
      f.current.position = position
      f.tick(++clock)
    }
    assert.equal(f.rates.length, updates, 'a change in fill alone must not retime the animation')
  }
  f.clean()
})

test('without animation playback APIs the fallback duration uses the whole tile', async () => {
  const f = await fixture({ legacy: true })
  f.tick(1)
  assert.deepEqual(f.durations, [['--' + ns + '-spark-duration', '11.111s']])
  f.current.position = .87
  f.tick(50)
  assert.equal(f.durations.length, 1)
  f.clean()
})
