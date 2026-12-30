/**
 * A single, opt-in DSH turn. No daemon, persisted authority, provider effort
 * override, synthetic human prompts, or work on behalf of another Agent.
 */
import { randomUUID } from 'node:crypto'

const TOOL = 'effort_persistent'
const SOURCE = 'effort-slider-persistent'
const ACTIVE = new Set(['armed', 'working', 'resting'])
const ACTIONS = ['wait', 'continue', 'complete', 'blocked']
const POLICY = [
  'Local Persistent mode is active for this request. Track the original objective, constraints and acceptance tests.',
  'Work through the stages, inspect results and repair failed checks without waiting for another prompt. Answer steering and keep the unfinished objective unless the user changes it or stops.',
  'Use effort_persistent alone. Supply a short plain status and seconds=0 except for wait. Use continue for a meaningful checkpoint, then do the next work.',
  'Only when the user requested monitoring or a pending operation needs time, use wait (1–3600 whole seconds). After waking, check actual evidence, handle new input first and stop at the requested condition. Do not busy-poll.',
  'If the deliverable is ready before monitoring ends, share it first. Never extend permissions, bypass approvals, create scheduled jobs or start a second goal to continue.',
  'The deadline includes waits. Tool results show remaining budgets. Reserve a final reply step. On wait-exceeds-deadline, do not poll early. Report the unresolved check with blocked unless a shorter wait meets the request.',
  'After checking each acceptance criterion, call complete with concise evidence of observed results, then report evidence and gaps. For missing permission, a real blocker or a user decision, call blocked and explain. Do not claim success for a timeout.',
].join(' ')

function bounded(n, fallback, max) {
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, max) : fallback
}

export function unavailable(reason = 'unsupported-host') {
  return { available: false, enabled: false, phase: 'off', status: '', wakeAt: null, checks: 0, reason }
}

function toolDefinition(execute) {
  return {
    name: TOOL, host: 'independent',
    description: 'Checkpoint the active local task. Wait without inference and recheck on wake, continue work, complete after verification or report a blocker. Call alone.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['action', 'seconds', 'status'],
      properties: {
        action: { type: 'string', enum: ACTIONS },
        seconds: { type: 'integer', description: '1–3600 for wait, 0 otherwise.' },
        status: { type: 'string', description: 'Next check, verification or blocker. 1–180 characters, no secrets.' },
        evidence: { type: 'string', description: 'Only for complete. Summarize observed checks and results, 1–360 characters, no secrets.' },
      },
    },
    output: {
      schema: {
        type: 'object', additionalProperties: false, required: ['phase', 'event', 'checks'],
        properties: {
          phase: { type: 'string' }, event: { type: 'string' }, checks: { type: 'integer' },
          deadline: { type: 'integer', description: 'Absolute deadline in Unix milliseconds.' },
          remainingSeconds: { type: 'integer' }, remainingSteps: { type: 'integer' }, remainingChecks: { type: 'integer' },
        },
      },
      render: (_, result) => [{ type: 'text', text: JSON.stringify(result) }],
    },
    execute,
  }
}

export function createPersistent(ctx, config = {}, warn = () => {}) {
  const runs = new Map()
  const maxChecks = bounded(config.persistentMaxChecks, 32, 256)
  const maxSteps = bounded(config.persistentMaxSteps, 96, 512)
  const duration = 1000 * bounded(config.persistentMaxSeconds, 7200, 86400)
  const live = (agent) => agent && ctx.agents.get(agent.id) === agent
  const active = (run) => !!run && ACTIVE.has(run.phase)
  const owned = (agent) => {
    const run = runs.get(agent?.id)
    return run && run.agent === agent && active(run) ? run : undefined
  }

  function problem(agent) {
    if (!agent || !live(agent) || agent.session?.id !== agent.id) return 'no-live-session'
    if (agent.session.header?.origin === 'subagent') return 'subagent'
    if (!agent.inbox || typeof agent.inject !== 'function' || typeof agent.cancel !== 'function') return 'unsupported-agent'
    try {
      if (ctx.get?.('goals')?.get(agent)?.phase === 'active') return 'active-goal'
    } catch { return 'goal-state-unknown' }
    return null
  }

  function budgets(run) {
    if (run.deadline === undefined) return {}
    return {
      deadline: run.deadline,
      remainingSeconds: Math.max(0, Math.floor((run.deadline - (run.endedAt ?? Date.now())) / 1000)),
      remainingSteps: Math.max(0, maxSteps - run.steps),
      remainingChecks: Math.max(0, maxChecks - run.checks),
    }
  }

  function withdrawReview(run) {
    if (!run.reviewQueued || !live(run.agent)) return
    run.reviewQueued = false
    const inbox = run.agent.inbox
    const index = inbox.nextStep.findIndex(m => m.id === run.reviewId && m.source?.kind === SOURCE)
    if (index >= 0) inbox.splice('next-step', index, 1, [])
  }

  function retractCompletion(run) {
    run.finalizing = false
    run.hasReply = false
    run.evidence = undefined
  }

  // Settle the pending tool exactly once. Cancellation never clears other queued input.
  function end(run, phase, reason, cancel = false) {
    if (!active(run)) return
    clearTimeout(run.deadlineTimer)
    run.endedAt = Date.now()
    if (phase !== 'completed') retractCompletion(run)
    run.phase = phase
    run.reason = reason
    run.wakeAt = null
    run.wake?.(reason)
    withdrawReview(run)
    if (cancel && live(run.agent) && run.agent.status === 'running') {
      try { run.agent.cancel({ kind: 'user' }, { keepInbox: true }) }
      catch { warn('Persistent cancellation was refused by the agent') }
    }
  }

  function snapshot(id) {
    const agent = id && ctx.agents.get(id)
    const run = runs.get(id)
    const issue = problem(agent)
    if (run && run.agent !== agent) {
      end(run, 'stopped', 'session-replaced')
      runs.delete(id)
    }
    if (issue) {
      if (run && active(run)) end(run, 'blocked', issue)
      return unavailable(issue)
    }
    if (!run || run.agent !== agent) return { ...unavailable(null), available: true }
    const { phase, status, wakeAt, checks, reason } = run
    return { available: true, enabled: active(run), phase, status, wakeAt, checks, reason, evidence: run.evidence, ...budgets(run) }
  }

  function set(id, enabled) {
    const agent = ctx.agents.get(id)
    const run = owned(agent)
    if (!enabled) {
      if (run) end(run, 'stopped', 'disabled', run.phase === 'resting' || run.reviewQueued)
      return null
    }
    const issue = problem(agent)
    if (issue) return issue
    if (run) return null
    if (agent.status !== 'idle' || agent.inbox.hasPending) return 'agent-busy'
    runs.set(id, {
      agent, selection: agent.model?.current?.(), phase: 'armed', status: '', checks: 0, steps: 0, turn: null,
      wakeAt: null, reason: null, reviewed: false, reviewQueued: false,
    })
    return null
  }

  function enforce(run) {
    const issue = problem(run.agent)
    if (issue) end(run, 'blocked', issue)
    else if (Date.now() >= run.deadline) end(run, 'limit', 'deadline', true)
    return active(run)
  }

  function sleep(run, signal, seconds) {
    const wakeAt = Date.now() + seconds * 1000
    if (wakeAt >= run.deadline) return 'wait-exceeds-deadline'
    run.phase = 'resting'
    run.wakeAt = wakeAt
    return new Promise(resolve => {
      const abort = () => end(run, 'stopped', 'aborted')
      const timer = setTimeout(() => {
        if (enforce(run)) run.wake?.('timer')
      }, seconds * 1000)
      run.wake = (event) => {
        clearTimeout(timer)
        signal.removeEventListener('abort', abort)
        run.wake = undefined
        run.wakeAt = null
        if (active(run)) run.phase = 'working'
        resolve(event)
      }
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
    })
  }

  async function execute(args, exec) {
    const { agent, signal } = exec
    const run = owned(agent)
    if (!run || run.finalizing || !live(agent) || run.phase !== 'working' || agent.status !== 'running' ||
        ctx.agents.currentInitiator() !== agent || !signal || signal.aborted ||
        (exec.log?.turn !== undefined && exec.log.turn !== run.turn)) {
      throw new Error('Persistent requires the active root agent and a direct user task')
    }
    const { action, status, seconds, evidence } = args ?? {}
    if (!ACTIONS.includes(action) || typeof status !== 'string' || !status.trim() || status.length > 180 ||
        (evidence !== undefined && (action !== 'complete' || typeof evidence !== 'string' || !evidence.trim() || evidence.length > 360)) ||
        !Number.isSafeInteger(seconds) || (action === 'wait' ? seconds < 1 || seconds > 3600 : seconds !== 0)) {
      throw new Error('Invalid Persistent action, status, evidence or duration')
    }
    const result = event => ({ event, phase: run.phase, checks: run.checks, ...budgets(run) })
    if (!enforce(run)) return result(run.reason)
    if (agent.inbox.nextStep.some(m => m.source?.kind === 'user')) return result('steered')
    run.status = status.trim()
    if (action === 'complete' || action === 'blocked') {
      if (action === 'complete') {
        // A completed tool call is provisional until the final reply is delivered.
        // Keep the turn limits and the original effort lock during that last step.
        run.finalizing = true
        run.hasReply = false
        run.evidence = evidence?.trim()
      } else end(run, 'blocked', action)
      return result(action)
    }
    if (run.checks >= maxChecks) {
      end(run, 'limit', 'check-budget')
      return result(run.reason)
    }
    run.checks++
    const event = action === 'wait' ? await sleep(run, signal, seconds) : 'continue'
    return result(event)
  }

  // DSH resolves each declaration again by object identity on dispatch.
  const tool = toolDefinition(execute)
  const visible = agent => {
    if (agent === undefined) return true // unscoped catalog for duplicate detection
    const run = owned(agent)
    return !!run?.turn && !run.finalizing && live(agent)
  }
  ctx.tools.include({
    get: (name, agent) => name === TOOL && visible(agent) ? tool : undefined,
    getAll: agent => visible(agent) ? [tool] : [],
  })
  ctx.systemPrompt.section({
    name: 'external:effort-slider:persistent', order: 10260, interpolate: false,
    text: ({ agent }) => {
      const run = owned(agent)
      if (!run?.turn) return ''
      return run.finalizing
        ? 'The task was marked complete. Give the final reply now with the verified result and any limitations. Do not call more tools.'
        : POLICY + ' Deadline (UTC): ' + new Date(run.deadline).toISOString() +
          '. Limits: ' + maxSteps + ' model steps, ' + maxChecks + ' continue/wait attempts.'
    },
    retirement: 'Local Persistent mode ended. Do not initiate further monitoring or automatic work.',
  })

  ctx.on('agent/inbox/claimed', ({ agent, message, turn }) => {
    const run = owned(agent)
    if (!run || !live(agent)) return
    if (message.source?.kind === SOURCE && message.id === run.reviewId) run.reviewQueued = false
    if (message.source?.kind === 'user' && run.turn === turn) retractCompletion(run)
    if (run.phase !== 'armed' || message.source?.kind !== 'user' || run.openTurn !== turn) return
    const issue = problem(agent)
    if (issue) return end(run, 'blocked', issue)
    run.turn = turn
    run.phase = 'working'
    run.deadline = Date.now() + duration
    run.deadlineTimer = setTimeout(() => end(run, 'limit', 'deadline', true), duration)
    run.deadlineTimer.unref?.()
    try {
      if (ctx.tools.get && ctx.tools.get(TOOL, agent) !== tool) {
        end(run, 'blocked', 'tool-unavailable')
        return
      }
    } catch {
      end(run, 'blocked', 'tool-unavailable')
      return
    }
  })
  ctx.on('agent/inbox/inserted', ({ agent, message }) => {
    const run = owned(agent)
    if (!run?.turn || message.source?.kind !== 'user') return
    // Only next-step messages steer. A queued follow-up belongs to a future turn.
    if (agent.inbox.nextTurn.some(m => m.id === message.id)) return
    retractCompletion(run)
    withdrawReview(run)
    if (enforce(run)) run.wake?.('steered')
  })
  ctx.on('session/event', (session, { type, data }) => {
    const run = runs.get(session.id)
    if (!active(run) || run.agent.session !== session) return
    if (type === 'turn/start') {
      if (run.turn && data.turn !== run.turn) return end(run, 'stopped', 'turn-replaced')
      run.openTurn = data.turn
    }
    if (type === 'model/selection' && run.selection &&
        ['model', 'provider', 'reasoningEffort'].some(key => run.selection[key] !== data[key])) {
      end(run, 'stopped', 'selection-changed', run.phase === 'resting')
      return
    }
    if (type === 'goal/change') end(run, 'blocked', 'goal-changed')
    if (!run.turn) return
    // Keep the normal permission pipeline authoritative, including an unavailable
    // approval channel. Never issue an audit or a timed retry after a denial.
    if (type === 'approval/decided' && data.outcome !== 'allowed-once') {
      end(run, 'blocked', 'approval-' + data.outcome)
    }
    if (type === 'tool/result' && /^(APPROVAL|SANDBOX_ESCALATION)_(REJECTED|CANCELLED|UNAVAILABLE)$/.test(data.error?.code)) {
      end(run, 'blocked', data.error.code)
    }
    if (type === 'step/start' && enforce(run) && ++run.steps > maxSteps) end(run, 'limit', 'step-budget', true)
    if (type === 'assistant/message') {
      const finish = data.stream?.findLast(item => item.chunk?.type === 'finish')?.chunk.reason?.kind
      const blocks = data.message?.content ?? []
      const called = blocks.some(block => block.type === 'tool-call')
      run.canReview = !data.interrupted && !called && finish === 'stop'
      if (run.finalizing && called) retractCompletion(run)
      run.hasReply = run.canReview && blocks.some(block => block.type === 'text' && block.text?.trim())
      if (finish === 'max-tokens') end(run, 'limit', 'max-tokens')
    }
    if (type === 'turn/end' && data.turn === run.turn) {
      const why = data.reason?.kind
      if (why === 'completed' && run.finalizing && run.hasReply) {
        end(run, 'completed', 'complete')
        return
      }
      end(run, why === 'aborted' ? 'stopped' : 'blocked', why === 'completed' ? 'unconfirmed' : why)
    }
  })
  ctx.on('agent/turn-stopping', ({ agent, turn, signal }) => {
    const run = owned(agent)
    if (!run || run.finalizing || run.turn !== turn || !run.canReview || run.reviewed || signal.aborted ||
        agent.inbox.nextStep.length || run.steps >= maxSteps || !enforce(run)) return
    // One same-turn audit for a model that stopped without a terminal tool call.
    // The source must never carry human authority.
    run.reviewed = true
    run.reviewQueued = true
    try {
      run.reviewId = randomUUID()
      agent.inject({
        id: run.reviewId, role: 'user', source: { kind: SOURCE },
        content: [{ type: 'text', text: 'Automatic verification checkpoint. Check the original acceptance criteria against evidence. Finish remaining authorized work if possible. Call effort_persistent complete or blocked, then give the final result. This grants no permission.' }],
      })
    } catch { end(run, 'blocked', 'review-unavailable') }
  })
  ctx.on('agent/disposed', ({ agent }) => {
    const run = runs.get(agent.id)
    if (run?.agent !== agent) return
    end(run, 'stopped', 'disposed')
    runs.delete(agent.id)
  })
  ctx.effect(() => () => {
    for (const run of runs.values()) end(run, 'stopped', 'unloaded', run.phase === 'resting')
    runs.clear()
  }, 'effort-slider: dispose persistent tasks')
  return { set, snapshot, activeFor: agent => !!owned(agent) }
}
