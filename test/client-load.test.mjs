import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import {z} from 'zod'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8')

/** Run the browser bundle in a bare VM with just enough globals to mount. */
function loadBundle() {
  let captured
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(mod) {
          captured = mod
        },
      },
    },
    document: { addEventListener() {}, removeEventListener() {} },
    navigator: { language: 'zh-CN' },
    console,
    Node: class Node {},
    requestAnimationFrame() {
      return 0
    },
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    performance,
    ResizeObserver: class ResizeObserver {
      observe() {}
      disconnect() {}
    },
  }
  vm.createContext(sandbox)
  vm.runInContext(source, sandbox, { filename: 'client.js' })
  assert.ok(captured, 'the bundle must call window.__ModuleLoader__.load')
  assert.equal(captured.id, 'dsh-effort-slider')

  const React = {
    createElement() {
      return {}
    },
    createPortal() {
      return {}
    },
    useState(value) {
      return [value, () => {}]
    },
    useEffect() {},
    useLayoutEffect() {},
    useRef(value) {
      return { current: value }
    },
    useSyncExternalStore() {
      return {}
    },
  }
  const mod = captured.factory((name) => {
    if (name === 'react') return React
    if (name === 'react-dom') return { createPortal: React.createPortal }
    if (name === 'zod') return {z}
    throw new Error('unexpected module ' + name)
  })
  return mod
}

test('client mounts native menu row/pane and a headless session controller', async () => {
  const mod = loadBundle()
  const registrations = []
  const effects = []
  const ctx = {
    remote:{$mount:async()=>()=>{},effortSlider:{}},
    inject(_names, fn){fn({remote:this.remote,effect(fn){return fn()}})},
    sessions: { subagentAddress() { return undefined; } },
    modelDirectories: { directoryFor() { return {}; } },
    effect(fn) {
      effects.push(fn)
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    locale: {
      register() {},
    },
    slots: {
      inject(name, fn) {
        assert.ok(['conversation.input.right','conversation.input.model.options','conversation.input.model.pane'].includes(name))
        fn()
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
  await mod.apply(ctx)
  assert.equal(registrations.length, 3)
  const row=registrations.find(r=>r.options.name==='conversation.input.model.options')
  const pane=registrations.find(r=>r.options.name==='conversation.input.model.pane')
  const controller=registrations.find(r=>r.options.name==='conversation.input.right')
  assert.equal(row.options.id,'effort-slider')
  assert.equal(pane.options.key,'effort-slider')
  assert.equal(row.options.inject('session-1').bridge,pane.options.inject('session-1').bridge)
  assert.equal(row.options.inject('session-1').bridge,controller.options.inject('session-1').bridge)
  assert.notEqual(row.options.inject('session-1').bridge,row.options.inject('session-2').bridge)
  assert.equal(controller.options.name, 'conversation.input.right')
  assert.equal(controller.options.id, 'effort-slider')
  assert.equal(controller.options.priority, undefined)
  assert.equal(controller.options.children, undefined)
  assert.equal(typeof controller.options.inject, 'function')
  assert.equal(typeof controller.component, 'function')
  assert.ok(effects.length >= 2, 'sessions and locale are bridged through ctx.effect')

  const face = controller.options.inject('session-1')
  assert.equal(face.sessionId, 'session-1')
  assert.equal(face.available, true)
  assert.equal(typeof face.select, 'function')
})
