import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mount } from '../index.js'

// Minimal public DSH event contract. The live harness exercises actual timing.
function setup(t, config = {}) {
  const bus = new EventEmitter()
  const id = 'test-session'
  const inbox = { nextStep: [], nextTurn: [], get hasPending() { return !!(this.nextStep.length || this.nextTurn.length) } }
  const abort = new AbortController()
  const selection = { model: 'test', provider: 'local', reasoningEffort: 'high' }
  const agent = {
    id, session: { id, header: {} }, status: 'idle', inbox, model: { current: () => selection },
    inject(m) { inbox.nextStep.push(m) }, cancel() { abort.abort() },
  }
  const sections = []
  let registry, initiator = agent, goal
  const ctx = {
    inject(names, fn) { if (names.includes('tools')) fn(this) },
    effect(fn) { const dispose = fn(); if (typeof dispose === 'function') t.after(dispose) },
    on: bus.on.bind(bus),
    get: name => name === 'goals' ? { get: () => goal } : undefined,
    tools: { include(r) { registry = r }, get: (name, scope) => registry.get(name, scope) },
    agents: { get: key => key === id ? agent : undefined, currentInitiator: () => initiator },
    systemPrompt: { section(s) { sections.push(s) } },
    sessions: { get: key => key === id ? agent.session : undefined },
    sessionQuery: { observeSession: async () => { throw Error('unknown session') } },
  }
  const controller = mount(ctx, config)
  controller.bind(ctx)
  const request = async body => body ? controller.write(id,body) : controller.read(id)
  const event = (type, data) => bus.emit('session/event', agent.session, { type, data })
  const tool = () => registry.get('effort_persistent', agent)
  const inspect = async () => (await request()).persistent
  const call = (action, seconds = 0) => tool().execute({ action, seconds, status: 'status' }, { agent, signal: abort.signal })
  const stop = () => bus.emit('agent/turn-stopping', { agent, turn: 1, signal: abort.signal })
  const reply = (text, kind = 'stop') => event('assistant/message', {
    message: { content: [{ type: 'text', text }] }, stream: [{ chunk: { type: 'finish', reason: { kind } } }],
  })
  return {
    ctx, agent, bus, event, tool, controller, inspect, sections, request, call, stop, reply,
    setGoal: v => { goal = v }, setCaller: v => { initiator = v },
    async start(source = 'user') {
      assert.equal((await request({ persistent: true })).persistent.phase, 'armed')
      agent.status = 'running'
      event('turn/start', { turn: 1 })
      bus.emit('agent/inbox/claimed', { agent, message: { source: { kind: source } }, turn: 1 })
    },
  }
}

test('Persistent requires a separate write, known session and independent idle root', async t => {
  const x = setup(t)
  const post = () => x.request({persistent:true})
  await assert.rejects(x.request({persistent:true,fast:true}), /Invalid/)
  await assert.rejects(x.request({persistent:'yes'}), /Invalid/)
  await assert.rejects(x.controller.write('unknown',{persistent:true}), /unknown session/)
  x.agent.session.header.origin = 'subagent'
  await assert.rejects(post(), /subagent/)
  x.agent.session.header.origin = 'user'
  x.setGoal({ phase: 'active' })
  await assert.rejects(post(), /active-goal/)
  x.setGoal(undefined)
  x.agent.status = 'running'
  await assert.rejects(post(), /agent-busy/)
  assert.equal((await x.inspect()).phase, 'off')
})

test('A disabled host never acknowledges a Persistent write', async t => {
  const x = setup(t, { persistentEnabled: false })
  assert.equal((await x.inspect()).available, false)
  await assert.rejects(x.request({persistent:true}), /unsupported-host/)
})

test('A background source cannot start a task or acquire its tool', async t => {
  const x = setup(t)
  await x.start('scheduled')
  assert.equal(x.tool(), undefined)
  assert.equal(x.sections.find(s=>s.name.endsWith(":persistent")).text({ agent: x.agent }), '')
})

test('Scope, driver identity, duration and concurrent sleeps are enforced', async t => {
  const x = setup(t)
  await x.start()
  assert.equal(x.ctx.tools.get('effort_persistent', { ...x.agent }), undefined)
  x.setCaller({})
  await assert.rejects(x.call('wait', 5), /active root/)
  x.setCaller(x.agent)
  for (const seconds of [-1, 0, 1.5, 3601]) await assert.rejects(x.call('wait', seconds), /Invalid/)
  const waiting = x.call('wait', 60)
  assert.equal((await x.inspect()).phase, 'resting')
  await assert.rejects(x.call('wait', 10), /active root/)
  x.bus.emit('agent/inbox/inserted', { agent: x.agent, message: { source: { kind: 'user' } } })
  assert.equal((await waiting).event, 'steered')
  assert.equal((await x.inspect()).phase, 'working')
  assert.equal((await x.inspect()).wakeAt, null)
})

test('Disabling a resting task settles exactly once and makes the tool inaccessible', async t => {
  const x = setup(t)
  await x.start()
  const wait = x.call('wait', 60)
  await x.request({ persistent: false })
  assert.equal((await wait).event, 'disabled')
  assert.equal((await x.inspect()).phase, 'stopped')
  assert.equal(x.tool(), undefined)
  assert.equal((await x.request({persistent:false})).persistent.enabled, false)
})

test('One host-originated audit only, with no human authority or new user turn', async t => {
  const x = setup(t)
  await x.start()
  x.reply('Draft')
  x.stop()
  assert.equal(x.agent.inbox.nextStep.shift().source.kind, 'effort-slider-persistent')
  x.stop()
  assert.equal(x.agent.inbox.hasPending, false)
  x.event('turn/end', { turn: 1, reason: { kind: 'completed' } })
  assert.equal((await x.inspect()).reason, 'unconfirmed')
})

test('Only an acknowledged task and final text count as completion', async t => {
  for (const text of ['Done', ' ']) {
    const x = setup(t)
    await x.start()
    await x.call('complete')
    assert.equal((await x.inspect()).phase, 'working')
    assert.equal(x.tool(), undefined)
    x.reply(text)
    x.stop()
    x.event('turn/end', { turn: 1, reason: { kind: 'completed' } })
    assert.equal((await x.inspect()).phase, text.trim() ? 'completed' : 'blocked')
  }
})

test('Denial, truncation, model switch or an abort disarm without automatic review', async t => {
  for (const [type, data, expected] of [
    ['approval/decided', { outcome: 'rejected' }, 'blocked'],
    ['tool/result', { error: { code: 'SANDBOX_ESCALATION_CANCELLED' } }, 'blocked'],
    ['tool/result', { error: { code: 'APPROVAL_UNAVAILABLE' } }, 'blocked'],
    ['model/selection', { provider: 'local', model: 'test', reasoningEffort: 'max' }, 'stopped'],
    ['turn/end', { turn: 1, reason: { kind: 'aborted' } }, 'stopped'],
    ['assistant/message', { stream: [{ chunk: { type: 'finish', reason: { kind: 'max-tokens' } } }] }, 'limit'],
  ]) {
    const x = setup(t)
    await x.start()
    x.event(type, data)
    x.reply('Incomplete')
    x.stop()
    assert.equal((await x.inspect()).phase, expected)
    assert.equal(x.agent.inbox.hasPending, false)
  }
})

test('A requested wait must fit the remaining time and checkpoint budget', async t => {
  const x = setup(t, { persistentMaxChecks: 1 })
  await x.start()
  await x.call('continue')
  assert.equal((await x.call('wait', 30)).event, 'check-budget')
  const y = setup(t, { persistentMaxSeconds: 5 })
  await y.start()
  assert.equal((await y.call('wait', 6)).event, 'wait-exceeds-deadline')
})


test('the Fast preference survives a persistent turn without changing or waking it', async t => {
  const home = mkdtempSync(join(tmpdir(),'dsh-persistent-fast-'))
  const prev = process.env.DSH_HOME
  process.env.DSH_HOME = home
  t.after(() => {
    if (prev === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prev
    rmSync(home, {recursive:true,force:true})
  })
  const x = setup(t, {fastNotice:'normal-fast'})
  const fast = () => x.sections.find(a=>a.name.endsWith(':fast')).text({agent:x.agent})
  assert.equal(fast(),'')
  await x.request({fast:true})
  assert.equal(fast(),'normal-fast')
  await x.start()
  assert.match(fast(),/快速模式.*等待间隔/)
  const waiting = x.call('wait',30)
  const before = await x.inspect()
  for (const enabled of [false, true]) {
    await x.request({fast:enabled})
    assert.equal(Boolean(fast()),enabled)
    const now = await x.inspect()
    assert(now.remainingSeconds <= before.remainingSeconds)
    assert.deepEqual({...now, remainingSeconds: before.remainingSeconds}, before)
  }
  await x.request({persistent:false})
  assert.equal((await waiting).event,'disabled')
  assert.equal(fast(),'normal-fast')
})

function insert(x, lane) {
  const message = { id: 'followup', source: { kind: 'user' } }
  x.agent.inbox[lane].push(message)
  x.bus.emit('agent/inbox/inserted', { agent: x.agent, message })
  return message
}

test('Queue preserves rest, same-turn review and the next human message', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  const x = setup(t, { persistentMaxSeconds: 10, persistentMaxSteps: 8, persistentMaxChecks: 3 })
  await x.start()
  x.event('step/start', {})
  const pending = x.call('wait', 3)
  const queued = insert(x, 'nextTurn')
  t.mock.timers.tick(2000)
  const state = await x.inspect()
  assert.equal(state.phase, 'resting')
  assert.equal(state.deadline, 110000)
  assert.equal(state.remainingSeconds, 8)
  assert.equal(state.remainingSteps, 7)
  assert.equal(state.remainingChecks, 2)
  t.mock.timers.tick(1000)
  const result = await pending
  assert.equal(result.event, 'timer')
  assert.equal(result.remainingSeconds, 7)
  assert.equal(result.deadline, state.deadline)
  const second = x.call('wait', 1)
  t.mock.timers.tick(1000)
  assert.equal((await second).event, 'timer')
  x.reply('partial')
  x.stop()
  assert.equal(x.agent.inbox.nextStep.shift().source.kind, 'effort-slider-persistent')
  assert.deepEqual(x.agent.inbox.nextTurn, [queued])
})

test('Overlong wait returns budget to the model without resetting or looping', async t => {
  const x = setup(t, { persistentMaxSeconds: 10, persistentMaxChecks: 1 })
  await x.start()
  const before = await x.inspect()
  const rejected = await x.call('wait', 10)
  assert.equal(rejected.event, 'wait-exceeds-deadline')
  assert.equal(rejected.deadline, before.deadline)
  assert.equal(rejected.remainingChecks, 0)
  assert.equal(rejected.phase, 'working')
  assert.equal((await x.inspect()).wakeAt, null)
  assert.equal((await x.call('wait', 1)).event, 'check-budget')
})

test('Steering beats pending terminal actions and invalidates provisional evidence', async t => {
  const x = setup(t)
  await x.start()
  const finish = evidence => x.tool().execute({ action: 'complete', status: 'done', seconds: 0, evidence },
    { agent: x.agent, signal: new AbortController().signal })
  await assert.rejects(finish('x'.repeat(361)), /Invalid/)
  const first = await finish('3 tests passed')
  assert.equal((await x.inspect()).evidence, '3 tests passed')
  const message = insert(x, 'nextStep')
  assert.ok(!(await x.inspect()).evidence)
  for (const action of ['blocked', 'complete', 'wait']) {
    const event = await x.call(action, action === 'wait' ? 60 : 0)
    assert.equal(event.event, 'steered')
    assert.equal(event.deadline, first.deadline)
  }
  x.agent.inbox.nextStep.shift()
  x.bus.emit('agent/inbox/claimed', { agent: x.agent, message, turn: 1 })
  await finish('4 tests passed')
  x.reply('verified')
  x.event('turn/end', { turn: 1, reason: { kind: 'completed' } })
  const state = await x.inspect()
  assert.equal(state.phase, 'completed')
  assert.equal(state.evidence, '4 tests passed')
})

test('Steer does not reset the cutoff and a late timer cannot revive work', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  const x = setup(t, { persistentMaxSeconds: 5 })
  await x.start()
  const waiting = x.call('wait', 4)
  t.mock.timers.tick(3000)
  insert(x, 'nextStep')
  assert.equal((await waiting).remainingSeconds, 2)
  t.mock.timers.tick(2000)
  assert.equal((await x.inspect()).reason, 'deadline')
  assert.equal(x.tool(), undefined)
  t.mock.timers.tick(10000)
  assert.equal((await x.inspect()).phase, 'limit')
})

test('Approval denial while resting settles once and never claims the queue', async t => {
  const x = setup(t)
  await x.start()
  const waiting = x.call('wait', 60)
  const queued = insert(x, 'nextTurn')
  x.event('approval/decided', { outcome: 'rejected' })
  assert.equal((await waiting).phase, 'blocked')
  assert.equal(x.tool(), undefined)
  assert.deepEqual(x.agent.inbox.nextTurn, [queued])
  assert.equal((await x.inspect()).wakeAt, null)
})

test('Steer withdraws only the pending plugin audit and keeps human input', async t => {
  const x = setup(t)
  await x.start()
  const { inbox } = x.agent
  inbox.splice = (lane, index, n, items) => {
    assert.equal(lane, 'next-step')
    inbox.nextStep.splice(index, n, ...items)
  }
  x.reply('draft')
  x.stop()
  assert.equal(inbox.nextStep.length, 1)
  const followup = insert(x, 'nextStep')
  assert.deepEqual(inbox.nextStep, [followup])
  assert.equal((await x.inspect()).phase, 'working')
})

test('Unexpected turn replacement disarms without transferring authority', async t => {
  const x = setup(t)
  await x.start()
  const waiting = x.call('wait', 60)
  x.event('turn/start', { turn: 2 })
  assert.equal((await waiting).event, 'turn-replaced')
  assert.equal((await x.inspect()).phase, 'stopped')
  assert.equal(x.tool(), undefined)
})

test('Remote schemas transport snapshots and reject injected authority', async t => {
  const {TYPERT} = await import('../typert.js')
  const [read,write] = TYPERT.invocations
  const patch = write.parameters[1].codec.create()
  for (const bad of [{persistent:1},{persistent:true,sessionId:'b'},{persistent:true,deadline:999}]) {
    assert.equal(patch.safeParse(bad).success,false)
  }
  const x=setup(t)
  const check=async phase=>assert.equal(read.result.create().parse(await x.request()).persistent.phase,phase)
  await check('off')
  await x.start()
  await check('working')
  const sleep=x.call('wait',20)
  await check('resting')
  await x.request(patch.parse({persistent:false}))
  await sleep
  await check('stopped')
})

test('Exact native Max retained while Persistent suspends Ultra and locks writes',async t=>{
  const home=mkdtempSync(join(tmpdir(),'combo-max-'))
  const prior=process.env.DSH_HOME
  process.env.DSH_HOME=home
  t.after(()=>{if(prior===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=prior;rmSync(home,{recursive:true,force:true})})
  const x=setup(t)
  const selection={provider:'local',model:'test',reasoningEffort:'max'}
  x.agent.model.current=()=>selection
  const throttle=()=>x.sections.find(s=>s.name.endsWith(':throttle')).text({agent:x.agent,modelSelection:selection})
  await x.request({enabled:true,selection})
  assert.ok(throttle())
  await x.start()
  assert.equal(throttle(),'')
  await assert.rejects(x.request({enabled:false}), /locked/)
  await assert.rejects(x.request({fast:true,enabled:false}), /locked/)
  assert.equal((await x.request({fast:true})).fast,true)
  await x.call('complete')
  x.reply('Done')
  x.event('turn/end',{turn:1,reason:{kind:'completed'}})
  assert.ok(throttle())
  assert.deepEqual((await x.request()).selection,selection)
})
