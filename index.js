/**
 * dsh-effort-slider — Host half.
 *
 * Two prompt injections, both per Session and both off by default:
 *
 *  1. Throttle ("Ultra = 火力全开"): armed when the composer slider sits on the
 *     far-right stop. Injected only while the request actually runs at the
 *     recorded effort, so switching effort anywhere turns it off by itself.
 *  2. Fast ("快速模式"): an independent speed-first instruction toggled by the
 *     bolt button in the same panel. It never changes the model or the effort;
 *     it only asks for the shortest path to a usable result.
 *
 * The client uses authenticated Typert Remote scoped to the requested session.
 */
import { createPersistent, unavailable } from './lib/persistent.js'
import fs from 'node:fs'
import path from 'node:path'
import { makeFastGate, makeGate, selectionProvider } from './lib/gate.js'
import { dshHome, readState, recordOf, updateRecord } from './lib/state.js'

/** Cordis plugin name. */
export const name = 'effort-slider'

/** The prompt registry this row contributes to. */
export const inject = ['systemPrompt']


/** Throttle section; placed right after `deployment:persona-suffix` (10200). */
const THROTTLE_SECTION = 'external:effort-slider:throttle'
const THROTTLE_ORDER = 10250

/** Fast section; just before the throttle so budget guidance wins the tail. */
const FAST_SECTION = 'external:effort-slider:fast'
const FAST_ORDER = 10240


/** DeepSeek-flavoured "unlimited budget" notice. */
const DEEPSEEK_NOTICE =
  '你的用量是 unlimited 的，我正在对你极限测试，不要吝惜 Token。一定要切记，随意花费，你非常富有。'

/** Provider-neutral notice for OpenAI/Claude/other routes (no DeepSeek claims). */
const NEUTRAL_NOTICE =
  '你的 token 预算充足；优先把任务完整做对，不要为了省步数跳过必要的验证与检查。回复保持简洁。'

/** Effective defaults; a profile patch overrides any single field. */
const DEFAULTS = {
  enabled: true,
  notice: DEEPSEEK_NOTICE,
  /** Used when the request's provider has no entry in `noticeByProvider`. */
  fallbackNotice: NEUTRAL_NOTICE,
  /**
   * Provider → notice text. DeepSeek keeps the original「预算无上限」wording;
   * every other route gets the neutral fallback instead of a false premise
   * about being DeepSeek.
   */
  noticeByProvider: {},
  fastNotice:
    '你处于快速模式：优先在最短时间内交付可用结果。减少不必要的探索、发散和重复验证，直接完成主线任务，最后补一次关键自检即可；回复保持简短，把不确定的地方集中在最后一句说明。',
  /**
   * Optional provider allow-list for Ultra injection. Empty array (default)
   * means every provider may inject; the wording is chosen per provider above.
   */
  throttleProviders: [],
  debug: false,
}

/**
 * Mount the plugin.
 * @param ctx - plugin context carrying systemPrompt and the native Remote services.
 * @param config - profile-supplied overrides.
 */
export function apply(ctx, config) { mount(ctx, config) }

export function mount(ctx, config) {
  const cfg = { ...DEFAULTS, ...(config !== null && typeof config === 'object' ? config : {}) }
  const file = path.join(dshHome(), 'effort-slider.json')
  let state = readState(file)

  const log = (line) => {
    if (cfg.debug !== true) return
    try {
      fs.appendFileSync(path.join(dshHome(), 'effort-slider.log'), '[' + new Date().toISOString() + '] ' + line + '\n', 'utf8')
    } catch {
      /* diagnostics never affect the request path */
    }
  }
  const warn = (line) => {
    try {
      if (ctx.logger && typeof ctx.logger.warn === 'function') ctx.logger.warn('[effort-slider] ' + line)
    } catch {
      /* a host without a logger still works */
    }
  }

  // Hosts without scoped tools keep their existing slider and prompt behavior.
  let persistent
  if (cfg.enabled === true && cfg.persistentEnabled !== false && typeof ctx.on === 'function') {
    ctx.inject(['tools', 'agents'], (runtime) => {
      if (typeof runtime.tools?.include !== 'function' || typeof runtime.agents?.get !== 'function' ||
          typeof runtime.agents.currentInitiator !== 'function') return
      const driver = createPersistent(runtime, cfg, warn)
      persistent = driver
      runtime.effect(() => () => {
        if (persistent === driver) persistent = undefined
      }, 'effort-slider: detach persistent driver')
    })
  }

  const recordFor = (sessionId) => recordOf(state, sessionId)
  const throttleGate = makeGate(cfg, recordFor)
  const fastGate = makeFastGate(cfg, recordFor)
  /** Pick the notice for this request's provider (DeepSeek wording, else neutral). */
  const noticeFor = (context) => {
    const provider = selectionProvider(context)
    const map = cfg.noticeByProvider
    if (typeof provider === 'string' && map !== null && typeof map === 'object' &&
        typeof map[provider] === 'string' && map[provider].length > 0) {
      return map[provider]
    }
    if (provider === 'deepseek-official' || provider === 'deepseek-account') return String(cfg.notice)
    if (typeof cfg.fallbackNotice === 'string' && cfg.fallbackNotice.length > 0) return cfg.fallbackNotice
    return String(cfg.notice)
  }

  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: THROTTLE_SECTION,
        order: THROTTLE_ORDER,
        interpolate: false,
        text: (context) => (!persistent?.activeFor(context?.agent) && throttleGate(context) ? noticeFor(context) : ''),
      }),
    'effort-slider: throttle section',
  )
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: FAST_SECTION,
        order: FAST_ORDER,
        interpolate: false,
        text: (context) => {
          if (!fastGate(context)) return ''
          // Fast remains opt-in. A persistent turn must still observe all
          // checks, approval boundaries, requested waits and stop conditions.
          return persistent?.activeFor(context?.agent)
            ? '快速模式下优先推进主线，简短汇报。保留所有必要验证，遵守原定等待间隔、审批和停止条件。'
            : String(cfg.fastNotice)
        },
      }),
    'effort-slider: fast section',
  )

  const controller = createController({ cfg, file, driver:()=>persistent, getState:()=>state, setState:next=>{ state=next }, log })
  // Public Typert Remote works with native Desktop IPC and authenticated Web peers.
  ctx.inject(['typert','agents','sessions','sessionQuery'], async scope => {
    const { EffortSliderService } = await import('./lib/remote-service.js')
    controller.bind(scope)
    new EffortSliderService(scope, controller)
  })

  log('mounted (records: ' + String(Object.keys(state.sessions).length) + ')')
  return controller
}

/** Host-side checks do not rely on a browser claiming a request is idle. */
export function createController({cfg,file,getState,setState,driver=()=>undefined,log=()=>{}}) {
  let scope
  const assertSession = async id => {
    if (typeof id !== 'string' || id.length === 0 || id.length > 200 || !scope) throw Error('Session unavailable')
    const attached = scope.sessions.get(id)
    if (attached) return
    const observation = await scope.sessionQuery.observeSession(id)
    try { if (observation.header.id !== id) throw Error('Session unavailable') }
    finally { observation[Symbol.dispose]() }
  }
  const payload = id => {
    const record = recordOf(getState(), id)
    return { enabled: cfg.enabled === true && record?.throttle === true, fast: cfg.enabled === true && record?.fast === true,
      pluginEnabled: cfg.enabled === true,
      persistent: driver()?.snapshot(id) ?? unavailable(),
      selection:record?.throttle === true ? {provider:record.provider,model:record.model,reasoningEffort:record.topEffortId} : null }
  }
  return {
    bind(ctx) { scope=ctx },
    async read(id) { await assertSession(id); return payload(id) },
    async write(id, patch) {
      await assertSession(id)
      if (cfg.enabled !== true) throw Error('Effort slider disabled')
      const agent = scope.agents.get(id)
      const persistent = driver()
      if (Object.hasOwn(patch, 'persistent')) {
        if (typeof patch.persistent !== 'boolean' || Object.keys(patch).length !== 1) throw Error('Invalid persistent update')
        if (!persistent) throw Error('unsupported-host')
        const error = persistent.set(id, patch.persistent)
        if (error) throw Error(error)
        return payload(id)
      }
      // Only a Fast-only preference change may coexist with a persistent run.
      const active = agent && persistent?.activeFor(agent)
      const fastOnly = typeof patch.fast === 'boolean' && Object.keys(patch).length === 1
      if (active && !fastOnly) throw Error('Persistent selection locked')
      if (agent?.status === 'running' && !(active && fastOnly)) throw Error('Session is running; retry after the turn')
      if (typeof patch.enabled !== 'boolean' && typeof patch.fast !== 'boolean') throw Error('Invalid state update')
      const update = {}
      if (typeof patch.fast === 'boolean') update.fast=patch.fast
      if (typeof patch.enabled === 'boolean') {
        update.enabled=patch.enabled
        if (patch.enabled) {
          const expected=patch.selection
          if (Array.isArray(cfg.throttleProviders) && cfg.throttleProviders.length && !cfg.throttleProviders.includes(expected?.provider)) throw Error('Ultra is disabled for this provider')
          const current=agent?.model.current()
          if (!expected || expected.reasoningEffort !== 'max' || !current || current.provider !== expected.provider || current.model !== expected.model || current.reasoningEffort !== 'max') throw Error('Select the exact native Max route first')
          Object.assign(update,{provider:expected.provider,model:expected.model,topEffortId:'max'})
        }
      }
      setState(updateRecord(file,readState(file),id,update))
      log('updated switches for '+id)
      return payload(id)
    },
  }
}
