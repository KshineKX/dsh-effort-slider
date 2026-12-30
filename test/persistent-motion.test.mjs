import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const controls = fs.readFileSync(new URL('../scripts/persistent-controls.js', import.meta.url), 'utf8').trimEnd()
const client = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]

function fixture() {
  let time = 0, next = 0, mutation, disconnected = false
  const frames = new Map(), listeners = new Map(), classes = new Set()
  const events = {
    addEventListener(name, fn) { listeners.set(name, fn) },
    removeEventListener(name, fn) { if (listeners.get(name) === fn) listeners.delete(name) },
  }
  const document = { ...events, hidden: false }
  const media = { ...events, matches: false }
  const sandbox = {
    NS: 'slider', document, window: { matchMedia: () => media },
    performance: { now: () => time },
    requestAnimationFrame(fn) { frames.set(++next, fn); return next },
    cancelAnimationFrame(id) { frames.delete(id) },
    MutationObserver: class {
      constructor(fn) { mutation = fn }
      observe() {}
      disconnect() { disconnected = true }
    },
  }
  const { orbits, paint, start } = vm.runInNewContext(controls + '\n({orbits:persistentOrbits,paint:paintPersistentOrbit,start:animatePersistentOrbit})', sandbox)
  const stars = Array.from(orbits, () => ({
    setAttribute(name, value) { this[name] = Number(value) },
    getAttribute(name) { return String(this[name]) },
  }))
  const svg = { children: stars, closest() { return { classList: { contains: name => classes.has(name) } } } }
  const positions = () => stars.map(s => [s.cx, s.cy, s.r])
  return {
    orbits, stars, frames, media, document, listeners, positions,
    get disconnected() { return disconnected },
    sample(seconds) { paint(stars, seconds); return positions() },
    mount(speed) { return start(svg, speed) },
    toggle(name) { if (classes.has(name)) classes.delete(name); else classes.add(name); mutation() },
    step(ms) {
      time += ms
      const callbacks = [...frames.values()]
      frames.clear()
      for (const fn of callbacks) fn(time)
    },
  }
}

test('generated picker keeps the measured loop, a stationary rail and a static reduced-motion pose', () => {
  assert.ok(client.includes(controls))
  assert.doesNotMatch(client, /-persistent-drift\{[^}]+animation:[^}]*-sparkdrift/)
  assert.match(client, /@media\(prefers-reduced-motion:reduce\)/)
  const { orbits, sample } = fixture()
  assert.equal(orbits.length, 34)
  for (const [i, [rx, ry, speed, phase, radius]] of orbits.entries()) {
    assert.ok(speed > .98 && speed < 1.48)
    assert.ok(rx > 70 && rx < 110 && ry >= 5.3 && ry < 9.8)
    assert.ok(ry + radius <= 12)
    const pose = sample(2.32)[i]
    assert.ok(Math.abs(pose[0] - (115.2 + rx * Math.cos(phase))) < .001)
    assert.ok(Math.abs(pose[1] - (12 + ry * Math.sin(phase))) < .001)
    assert.deepEqual(sample(2.32 + 2 * Math.PI / speed)[i], pose)
  }
})

test('every particle rises at the left, moves right above the centre, descends at the right and returns below', () => {
  const { orbits, sample } = fixture()
  const shifts = [false, false, false, false]
  for (let i = 0; i < orbits.length; i++) {
    shifts.fill(false)
    let [x, y] = sample(1)[i]
    for (let frame = 1; frame <= 170; ++frame) {
      const [u, v] = sample(1 + frame / 25)[i]
      const dx = u - x, dy = v - y, midY = (v + y) / 2 - 12, midX = (u + x) / 2 - 115.2
      if (Math.abs(midY) > .2) {
        assert.ok(dx * midY < 0)
        shifts[dx > 0 ? 0 : 1] = true
      }
      if (Math.abs(midX) > 5) {
        assert.ok(dy * midX > 0)
        shifts[dy > 0 ? 2 : 3] = true
      }
      x = u; y = v
    }
    assert.ok(shifts.every(Boolean))
  }
})

test('the first 0.84 seconds turn faster and settle without a position jump', () => {
  const { sample } = fixture()
  const ratio = (from, to) => {
    const rates = []
    for (let i = from; i < to; i++) {
      const before = sample((i - 82) / 25), after = sample((i + 1 - 82) / 25)
      for (const [j, [x, y]] of before.entries()) {
        if (Math.abs(y - 12) > 5 && Math.abs(x - 115.2) < 50) rates.push((x - after[j][0]) / (y - 12))
      }
    }
    return median(rates)
  }
  const entry = ratio(90, 103), steady = ratio(108, 179)
  assert.ok(Math.abs(entry - .89) < .065, 'entry ' + entry)
  assert.ok(Math.abs(steady - .59) < .035, 'steady ' + steady)
  for (const boundary of [.8, .84, .88]) {
    const left = sample(boundary - .0001), right = sample(boundary + .0001)
    assert.ok(left.every(([x, y], i) => Math.hypot(x - right[i][0], y - right[i][1]) < .06))
  }
})

test('hide, visibility, reduced motion and cleanup pause the frame loop without duplicates', () => {
  const f = fixture()
  const dispose = f.mount()
  f.step(1000)
  assert.equal(f.frames.size, 1)
  const before = f.positions()
  f.toggle('closed')
  f.step(5000)
  assert.equal(f.frames.size, 0)
  assert.deepEqual(f.positions(), before)
  f.toggle('closed')
  f.step(40)
  assert.deepEqual(f.positions(), fixture().sample(1.04))
  f.document.hidden = true; f.listeners.get('visibilitychange')()
  assert.equal(f.frames.size, 0)
  f.document.hidden = false; f.listeners.get('visibilitychange')()
  f.media.matches = true; f.listeners.get('change')()
  assert.equal(f.frames.size, 0)
  assert.deepEqual(f.positions(), fixture().sample(2.32))
  f.media.matches = false; f.listeners.get('change')()
  f.listeners.get('change')()
  assert.equal(f.frames.size, 1)
  dispose()
  assert.equal(f.frames.size, 0)
  assert.equal(f.listeners.size, 0)
  assert.equal(f.disconnected, true)
  f.toggle('closed')
  f.toggle('closed')
  assert.equal(f.frames.size, 0)
})


test('the animated layer is contained beneath a separate fully opaque infinity button', () => {
  const css = fs.readFileSync(new URL('../scripts/persistent-picker.css',import.meta.url),'utf8')
  assert.match(css,/\.pickerNS-popup \.pickerNS-rail\{isolation:isolate;z-index:0\}/)
  assert.match(css,/\.pickerNS-persistent\{[^}]*z-index:2;/)
  assert.match(css,/\.pickerNS-persistent\[aria-pressed=true\]\{[^}]*background:#fff/)
  assert.match(css,/clip-path:inset\(0 14px 0 0\)/)
  assert.ok(!client.includes('Fast 和 Ultra 提示已暂停'))
  assert.ok(!client.includes('注入快速提示词'))
})

test('Fast changes the live angular velocity without restarting the orbit or entrance', () => {
  const f = fixture()
  const fast = { current: false }
  const release = f.mount(fast)
  const angle = () => {
    const [x,y] = f.positions()[0], [a,b] = f.orbits[0]
    return Math.atan2((y - 12)/b,(x - 115.2)/a)
  }
  const advance = ms => {
    const before = angle()
    f.step(ms)
    const d = angle()-before
    return Math.atan2(Math.sin(d), Math.cos(d))*1000/ms
  }
  f.step(1500)
  const natural = advance(300)
  fast.current = true
  const edge = advance(16)
  assert.ok(Math.abs(edge/natural-1)<.10)
  f.step(850)
  assert.ok(Math.abs(advance(300)/natural - 1.65) < .01)
  fast.current = false
  f.step(850)
  assert.ok(Math.abs(advance(300)/natural - 1) < .01)
  assert.equal(f.frames.size,1)
  release()
  assert.equal(f.frames.size,0)
})

test('the panel stays whole above a bottom composer and below a top composer', () => {
  const choose = vm.runInNewContext(controls + '\npickerBottom')
  assert.equal(choose({top:79,bottom:107},720,98),507)
  assert.equal(choose({top:590,bottom:618},720,98),138)
  for (let top=0;top<=142;top++) {
    const bottom=choose({top,bottom:top+28},170,98)
    assert.ok(bottom>=12 && 170-bottom-98>=12)
  }
})
