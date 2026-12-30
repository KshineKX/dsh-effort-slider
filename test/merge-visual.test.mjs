import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const read = file => fs.readFileSync(new URL('../scripts/' + file, import.meta.url), 'utf8')
const css = read('merge-visual.css')
const NS = 'pickerNS'
const h = (type, props, ...children) => ({ type, props, children: children.filter(Boolean) })
const { mergeBridge, holdGlyph } = vm.runInNewContext(read('merge-visual.js') + '\n({mergeBridge,holdGlyph})', { h, NS })
const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance,
  'expected ' + actual + ' ≈ ' + expected)

function sample(join, side) {
  const svg = mergeBridge(join, side)
  assert.equal(svg.type, 'svg')
  assert.equal(svg.props['aria-hidden'], true)
  assert.equal(svg.props.viewBox, '0 0 80 44')
  const [left, right] = svg.children.filter(c => c.type === 'circle').map(c => c.props)
  const path = svg.children.find(c => c.type === 'path')?.props
  assert.equal(right.cx, 60)
  assert.equal(right.cy, 22)
  assert.equal(left.cy, right.cy)
  near(right.cx - left.cx, svg.props['data-gap'])
  assert.ok(left.r >= 13 && left.r <= 16 && right.r >= 13 && right.r <= 14)
  return { left, right, path, gap: right.cx - left.cx }
}

test('the two gesture directions share a fixed ∞ target, a 40px split and a 20px hold', () => {
  near(sample(0, 'in').gap, 40)
  near(sample(1, 'in').gap, 20)
  near(sample(1, 'out').gap, 0)
  near(sample(.5, 'out').gap, 20)
  assert.deepEqual(sample(1, 'in'), sample(.5, 'out'))
  assert.deepEqual(sample(0, 'in'), sample(0, 'out'))
  assert.deepEqual(sample(-1, 'in'), sample(0, 'in'))
  assert.deepEqual(sample(2, 'out'), sample(1, 'out'))
  assert.deepEqual(sample(NaN, 'in'), sample(0, 'in'))
  assert.equal(sample(1, 'out').path, undefined)
  assert.equal(sample(0, 'in').path, undefined)
  assert.match(css, /right:6px;top:50px;width:80px;height:44px/)
  assert.match(css, /pointer-events:none;z-index:1/)
})

test('the liquid waist is symmetric, widens continuously and meets each circle tangentially', () => {
  let previous = 0
  for (let i = 0; i <= 400; i++) {
    const { left, right, path, gap } = sample(i / 400, 'out')
    if (!path) {
      assert.ok(gap >= 35.5 || gap === 0)
      continue
    }
    assert.ok(path.opacity > 0 && path.opacity <= 1)
    const coords = path.d.split(' ').filter(word => !['M', 'C', 'L', 'Z'].includes(word)).map(Number)
    assert.equal(coords.length, 28)
    assert.ok(coords.every(Number.isFinite))
    const xy = Array.from({ length: 14 }, (_, j) => coords.slice(j * 2, j * 2 + 2))
    for (let j = 0; j < 7; j++) {
      const [x, y] = xy[j], [otherX, otherY] = xy[13 - j]
      near(x, otherX)
      near(y + otherY, 44)
      assert.ok(x >= 0 && x <= 80 && y >= 0 && y <= 22)
      if (j) assert.ok(x >= xy[j - 1][0])
    }
    for (const [index, handle, circle] of [[0, 1, left], [6, 5, right]]) {
      const [x, y] = xy[index], [hx, hy] = xy[handle]
      near(Math.hypot(x - circle.cx, y - circle.cy), circle.r)
      near((x - circle.cx) * (hx - x) + (y - circle.cy) * (hy - y), 0)
    }
    const neck = 22 - xy[3][1]
    near(xy[2][1], xy[3][1])
    near(xy[4][1], xy[3][1])
    assert.ok(neck >= previous && neck - previous < .14)
    previous = neck
  }
  assert.ok(previous > 13.9)
})

test('screen recording landmarks progress from a fine link to a nearly continuous pill', () => {
  for (const [distance, waist] of [[32, 4], [28, 8.5], [23, 11.5], [20, 13]]) {
    const { path, left } = sample((40 - distance) / 20, 'in')
    near(left.r, 16)
    const y = Number(path.d.split(' ')[9])
    near(22 - y, waist, 1)
  }
})

test('one timed ∞ stroke and a separate elastic white base leave the real hit target fixed', () => {
  const glyph = holdGlyph()
  assert.equal(glyph.props['aria-hidden'], true)
  const [base, progress] = glyph.children.map(path => path.props)
  assert.equal(base.d, progress.d)
  assert.match(progress.d, /^M10 7C7\.5 4\.6/)
  assert.equal(progress.pathLength, 1)
  assert.equal(progress.strokeDasharray, '1 1')
  assert.notEqual(base.stroke, progress.stroke)
  assert.match(css, /animation:pickerNS-trace var\(--hold-ms,1000ms\) linear both/)
  assert.match(css, /@keyframes pickerNS-trace\{from\{stroke-dashoffset:1\}to\{stroke-dashoffset:0\}\}/)
  assert.match(css, /\[aria-pressed=true\]::after\{[^}]*animation:pickerNS-merge-snap/)
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/)
})
