import assert from 'node:assert/strict'
import test from 'node:test'
import { clientHarness } from './helpers/gesture-harness.mjs'

const ns = 'dsh-codex-reasoning-effort-slider-'
const find = (h, name) => h.nodes().find(node => node.props.className?.split(' ').includes(ns + name))

test('the model heading is text-only and returns without changing the selection', async () => {
  const h = clientHarness()
  await h.click('trigger')
  await h.click('model-link')
  const title = find(h, 'menu-title')
  assert.equal(title.type, 'button')
  assert.deepEqual(Array.from(title.children), ['choose'])
  assert.equal(title.props.title, undefined)
  assert.equal(title.props.tabIndex, -1)
  assert.equal(find(h, 'menu-back'), undefined)
  assert.doesNotMatch(find(h, 'models').props.className, /hidden/)
  await h.click('menu-title')
  assert.match(find(h, 'models').props.className, /hidden/)
  assert.equal(find(h, 'trigger').props['aria-expanded'], true)
  assert.deepEqual(h.selections, [])
  h.unmount()
})

test('left arrow returns and model traversal targets model choices only', async () => {
  const h = clientHarness()
  await h.click('trigger')
  await h.click('model-link')
  const choices = [0,1].map(id => ({ focus() { focused = id }, scrollIntoView() {} }))
  let focused
  find(h, 'popup').props.ref.current = {
    querySelectorAll(selector) {
      assert.match(selector, /\[role="menuitemradio"\]:not\(:disabled\)/)
      return choices
    },
  }
  for (const [key, expected] of [['Home',0],['End',1],['ArrowDown',0],['ArrowUp',1]]) {
    find(h, 'models').props.onKeyDown({ key, preventDefault() {} })
    assert.equal(focused, expected)
  }
  find(h, 'models').props.onKeyDown({ key:'ArrowLeft', preventDefault() {}, stopPropagation() {} })
  await h.settle()
  assert.match(find(h, 'models').props.className, /hidden/)
  assert.equal(find(h, 'trigger').props['aria-expanded'], true)
  assert.deepEqual(h.selections, [])
  h.unmount()
})

test('Ultra alone has a white, neutral infinity control outside the merge animation', async () => {
  const h = clientHarness()
  await h.key('End')
  assert.equal(find(h, 'popup').props['data-effort'], 'ultra')
  const css = h.nodes().find(node => node.type === 'style').children[0]
  assert.match(css, /-popup\[data-persistent=off\]\[data-effort=ultra\]:not\(\[data-joining\]\) [^{]+-persistent\{\s*background:#fff;color:#69696d\}/)
  await h.key('ArrowLeft')
  assert.equal(find(h, 'popup').props['data-effort'], 'max')
  h.unmount()
})
