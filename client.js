window.__ModuleLoader__.load({
  id: 'dsh-effort-slider',
  factory(require) {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const { Switch, Modal, Button, Toast, IconAgentsOutlineRegular, IconWarningOutlineRegular } = require('@deepseek-ai/dsh-client-ui-primitives/client');
    const h = React.createElement;
    const { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore } = React;
    const NS = 'dsh-codex-reasoning-effort-slider';
    // apply(ctx) 的 ctx 不会进入组件作用域，宿主服务通过这个模块级引用桥接。
    const sessionsRef = { current: undefined };
    const teamRef = { current: undefined };
// The host owns actual Team mode and its persisted projection. No private
// settings file edits, no new Host RPC, no optimistic session state.
async function setOfficialTeamMode(service, configForms, sessionId, enabled) {
  if (!service) throw new Error('Agent Teams service unavailable')
  const result = await service.setEnabled(sessionId, enabled)
  if (!result?.ok) throw new Error(result?.error?.message || 'Agent Teams selection failed')

  // rc.1 exposes defaultEnabled as a live setting and the official toggle
  // saves it for new Sessions. rc.5 does not expose that field; never mutate
  // a non-served or non-live field. The current Session is already switched.
  if (!configForms) return { defaultUnconfirmed: false }
  try {
    const mirror = configForms.describe()
    await mirror.ensure()
    const snapshot = mirror.getSnapshot()
    if (!snapshot.view) return { defaultUnconfirmed: true }
    const entry = snapshot.view.namespaces.find(item => item.ns === 'agent-team')
    if (entry?.applies !== 'live' || typeof entry.value?.defaultEnabled !== 'boolean') return { defaultUnconfirmed: false }
    const saved = await configForms.get('agent-team').set('defaultEnabled', enabled)
    return { defaultUnconfirmed: saved !== true }
  } catch {
    return { defaultUnconfirmed: true }
  }
}

function teamConfirmationRequired(enabled, selection) {
  return enabled === false && selection !== undefined && selection.lastUsed !== null
}

/** Shared wire contract, embedded in the client at build time. No custom HTTP route. */
function effortRemoteContribution(z) {
  const text = (limit) => z.string().min(1).max(limit)
  const selection = z.object({ provider: text(256), model: text(256), reasoningEffort: text(64) }).strict()
  const sessionId = text(200)
  const count = z.number().int().nonnegative()
  const persistent = z.object({
    available:z.boolean(), enabled:z.boolean(), phase:text(32), status:z.string().max(180),
    wakeAt:count.nullable(), checks:count, reason:z.string().nullable(), evidence:text(360).optional(),
    deadline:count.optional(), remainingSeconds:count.optional(), remainingSteps:count.optional(), remainingChecks:count.optional(),
  }).strict()
  const state = z.object({ persistent, enabled: z.boolean(), fast: z.boolean(), pluginEnabled: z.boolean(), selection: selection.nullable() }).strict()
  const patch = z.object({ persistent:z.boolean().optional(), enabled: z.boolean().optional(), fast: z.boolean().optional(), selection: selection.optional() }).strict()
  const make = (method, parameters) => ({
    id: `dsh-effort-slider#effortSlider/${method}`, service: 'effortSlider', namespace: 'effortSlider', method,
    invocation: { kind: 'direct' }, parameters: parameters.map(([name, schema]) => ({name, wire:name, source:'json', codec:{mode:'strict',typeSymbol:`dsh-effort-slider#${name}`,create:()=>schema}})),
    result: { mode:'strict', typeSymbol:'dsh-effort-slider#State', create:()=>state },
  })
  return { package:'dsh-effort-slider', descriptors:[make('read',[['sessionId',sessionId]]),make('write',[['sessionId',sessionId],['patch',patch]])] }
}

    const ULTRA = '@effort-slider/ultra';
    const remoteRef = { current: undefined, ready: undefined };
    const remoteState = async (method, ...args) => {
      if (!remoteRef.current && remoteRef.ready) await remoteRef.ready;
      const service = remoteRef.current;
      if (!service) throw Error('Effort slider Remote unavailable');
      const result = await service[method](...args);
      if (!result?.ok) throw Error(result?.error?.message || 'Effort slider request failed');
      return result.value;
    };
    const readHostState = sessionId => remoteState('read', sessionId);
    const writeHostState = (sessionId, patch) => remoteState('write', sessionId, patch);
    const sameRoute = (a,b) => a && b && a.provider === b.provider && a.model === b.model && a.reasoningEffort === b.reasoningEffort;
    // One drawing plane below the real ∞ button. Keeping the button stationary
    // preserves pointer capture, focus and the target used for drag geometry.
    function mergeBridge(join, side) {
      const u = Number.isFinite(join) ? Math.max(0, Math.min(1, join)) : 0;
      const d = side === 'out' ? 40 * (1 - u) : 40 - 20 * u;
      const x = 60 - d, y = 22;
      const pull = Math.min(1, (40 - d) / 8);
      const split = Math.min(1, d / 20);
      const left = 13 + 3 * pull * (2 - pull) + 2 * (split - 1);
      const right = 14 - .6 * split * Math.min(1, (40 - d) / 12);
      const contact = Math.max(0, Math.min(1, (35.5 - d) / 15.5));
      const neck = 13 * (1 - Math.pow(1 - contact, 1.5)) + (1 - split);
      let bridge = null;
      if (contact > 0 && d > 0) {
        // Two mirrored pairs of cubics. The outer handles follow each circle's
        // tangent; the handles at the narrowest point are horizontal.
        const mid = x + d * left / (left + right);
        function tangent(cx, radius, cosine, direction) {
          const sine = Math.sqrt(1 - cosine * cosine);
          const edge = cx + direction * radius * cosine;
          const height = radius * sine;
          const span = Math.abs(mid - edge);
          const handle = Math.min(span * .56, Math.max(0, height - neck) * sine / cosine);
          return {
            edge, height, handleX: edge + direction * handle,
            handleY: height - handle * cosine / sine,
            waist: mid - direction * span * .29,
          };
        }
        const a = tangent(x, left, split * (.92 - .63 * contact), 1);
        const b = tangent(60, right, split * (.92 - .74 * contact), -1);
        const path = [
          'M', a.edge, y - a.height,
          'C', a.handleX, y - a.handleY, a.waist, y - neck, mid, y - neck,
          'C', b.waist, y - neck, b.handleX, y - b.handleY, b.edge, y - b.height,
          'L', b.edge, y + b.height,
          'C', b.handleX, y + b.handleY, b.waist, y + neck, mid, y + neck,
          'C', a.waist, y + neck, a.handleX, y + a.handleY, a.edge, y + a.height, 'Z'
        ].join(' ');
        bridge = h('path', { d: path, opacity: Math.min(1, contact * 6) });
      }
      return h('svg', {
        className: NS + '-merge-bridge', viewBox: '0 0 80 44', width: 80, height: 44,
        'aria-hidden': true, focusable: 'false', fill: '#fff', 'data-join': u, 'data-gap': d,
      }, h('circle', { cx: x, cy: y, r: left }), bridge,
        h('circle', { cx: 60, cy: y, r: right }));
    }

    // One uninterrupted figure-eight. The stroke leaves the centre toward
    // the upper left, returns through the crossing and completes the right loop.
    function holdGlyph() {
      const path = 'M10 7C7.5 4.6 6.2 3.5 4.5 3.5a3.5 3.5 0 0 0 0 7C8 10.5 12 3.5 15.5 3.5a3.5 3.5 0 0 1 0 7C13.8 10.5 12.5 9.4 10 7Z';
      return h('svg', {
        className: NS + '-hold-glyph', viewBox: '0 0 20 14', width: 16, height: 12,
        'aria-hidden': true, focusable: 'false', fill: 'none', strokeWidth: 1.65,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('path', { d: path, stroke: '#bcbcc0' }),
      h('path', { d: path, stroke: '#592d96', pathLength: 1, strokeDasharray: '1 1',
        className: NS + '-hold-progress' }));
    }
    function pickerBottom(trigger, height, desired) {
      const above = trigger.top - 8;
      const below = trigger.bottom + 8;
      if (above < desired + 12 && height - below >= desired + 12) {
        return height - below - desired;
      }
      const room = Math.max(12, height - Math.min(desired, 98) - 12);
      return Math.min(room, Math.max(12, height - above));
    }

    // Browser-only state. The host owns the task and timer; closing the picker
    // or putting the tab to sleep must never schedule, wake or cancel a task.
    function usePersistent(sessionId, available, open, hydrate, generation, busyRef) {
      const current = useRef(null);
      const [view, setView] = useState(null);
      const visible = available && view?.owner === current.current && view?.owner?.id === sessionId ? view : null;
      const enabled = visible?.record?.enabled === true;

      useEffect(() => {
        if (!available || !sessionId) return;
        const owner = { id: sessionId, revision: 0, writing: false, reading: false };
        current.current = owner;
        const publish = (changes) => {
          if (current.current !== owner) return;
          setView(previous => ({ ...(previous?.owner === owner ? previous : {}), owner, ...changes }));
        };
        function reflect(record, changes = {}) {
          const phase = record?.phase;
          const transition = owner.phase !== phase;
          owner.phase = phase;
          if (transition) {
            clearTimeout(owner.resultTimer);
            changes.showResult = record?.reason !== 'disabled' && ['completed', 'stopped', 'blocked', 'limit'].includes(phase);
            if (changes.showResult) owner.resultTimer = setTimeout(() => publish({ showResult: false }), 2400);
          }
          publish({ record, ...changes, failed: false });
        }
        function fromHost(payload) {
          const record = payload?.persistent;
          if (payload?.pluginEnabled !== true ||
              record?.available !== true || typeof record.enabled !== 'boolean') return null;
          return record;
        }
        owner.refresh = async () => {
          if (owner.reading || owner.writing || current.current !== owner) return;
          const revision = ++owner.revision;
          const ticket = generation.current;
          owner.reading = true;
          try {
            const payload = await readHostState(sessionId);
            if (current.current !== owner || owner.revision !== revision) return;
            if (!payload || (payload.sessionId !== undefined && payload.sessionId !== sessionId)) throw new Error();
            if (ticket === generation.current && !busyRef.current) {
              hydrate(payload);
            }
            reflect(fromHost(payload));
          } catch {
            if (owner.revision === revision) publish({ failed: true });
          } finally {
            owner.reading = false;
          }
        };
        owner.toggle = async (target) => {
          if (current.current !== owner || owner.writing) return;
          owner.writing = true;
          ++owner.revision; // Ignore an older read even if it resolves after this write.
          publish({ pending: true, failed: false });
          try {
            const record = fromHost(await writeHostState(sessionId, { persistent: target }));
            if (record?.enabled !== target) throw new Error();
            reflect(record, { pending: false, warning: target });
            if (current.current === owner) {
              clearTimeout(owner.warningTimer);
              if (target) owner.warningTimer = setTimeout(() => publish({ warning: false }), 1600);
            }
            return current.current === owner;
          } catch (error) {
            // A dropped response can hide a successful write. Keep the last
            // confirmed state until a fresh Remote read resolves the ambiguity.
            publish({ failed: error?.message === 'agent-busy' ? 'busy' : true, pending: false });
          } finally {
            owner.writing = false;
          }
        };
        const refresh = () => { if (!document.hidden) void owner.refresh(); };
        document.addEventListener('visibilitychange', refresh);
        void owner.refresh();
        return () => {
          current.current = null;
          clearTimeout(owner.warningTimer);
          clearTimeout(owner.resultTimer);
          document.removeEventListener('visibilitychange', refresh);
        };
      }, [sessionId, available]);

      useEffect(() => {
        if (open) void current.current?.refresh();
      }, [open]);
      useEffect(() => {
        if (!enabled && !visible?.failed) return;
        const timer = setInterval(() => {
          if (!document.hidden) void current.current?.refresh();
        }, visible?.failed ? 5000 : visible?.record?.phase === 'armed' ? 2000 : 500);
        return () => clearInterval(timer);
      }, [sessionId, enabled, visible?.failed, visible?.record?.phase]);

      return {
        ...visible, enabled, locked: enabled || !!visible?.pending,
        request(enabled) {
          if (!visible?.record || visible.pending || visible.owner !== current.current) return Promise.resolve(false);
          return visible.owner.toggle(enabled);
        },
        toggle() { if (visible?.record && !visible.pending) void visible.owner.toggle(!enabled); }
      };
    }

    // Fit to the public Learn picker demonstration (25 fps). Each row is
    // [x radius, y radius, radians/second, phase at frame 140, size, alpha].
    // In SVG coordinates a positive angle moves right on top and left below.
    const persistentOrbits = [
      [103.5, 7.69, 1.2429, 2.868, 0.86, 0.63], [86.5, 9.78, 1.4693, 0.870, 0.86, 0.80],
      [80.3, 9.67, 1.4624, 1.648, 0.77, 0.79], [76.3, 8.80, 1.3700, 6.225, 1.15, 0.72],
      [75.7, 5.73, 1.0370, 3.331, 0.93, 0.47], [70.9, 5.53, 1.0087, 1.489, 1.47, 0.45],
      [93.6, 9.57, 1.4450, 2.388, 1.36, 0.79], [90.8, 7.77, 1.2598, 3.868, 1.09, 0.64],
      [88.1, 6.68, 1.1357, 2.548, 0.63, 0.55], [86.8, 6.69, 1.1420, 5.685, 1.76, 0.55],
      [101.0, 7.84, 1.2650, 3.463, 1.57, 0.64], [100.2, 5.43, 0.9935, 2.269, 1.72, 0.45],
      [80.3, 9.68, 1.4634, 4.786, 1.81, 0.79], [78.7, 7.32, 1.2050, 6.102, 1.03, 0.60],
      [89.7, 7.82, 1.2631, 4.258, 1.03, 0.64], [78.5, 9.39, 1.4279, 4.570, 1.03, 0.77],
      [93.1, 6.81, 1.1435, 1.921, 1.76, 0.56], [98.6, 7.48, 1.2221, 3.564, 1.47, 0.61],
      [83.0, 8.30, 1.3151, 4.948, 0.96, 0.68], [107.0, 7.70, 1.2479, 2.224, 1.15, 0.63],
      [86.0, 6.00, 1.0608, 3.786, 0.63, 0.49], [92.4, 6.78, 1.1537, 5.059, 1.12, 0.56],
      [70.3, 6.88, 1.1431, 5.007, 1.12, 0.56], [102.7, 7.70, 1.2500, 6.008, 1.76, 0.63],
      [109.9, 9.63, 1.4555, 5.024, 0.96, 0.79], [104.0, 7.50, 1.2230, 1.018, 0.99, 0.62],
      [105.3, 7.63, 1.2350, 4.288, 1.43, 0.63], [108.0, 7.05, 1.1735, 4.364, 1.38, 0.58],
      [104.5, 8.72, 1.3544, 4.160, 1.03, 0.72], [90.7, 7.86, 1.2650, 2.532, 0.68, 0.65],
      [99.4, 5.34, 1.0022, 5.407, 1.36, 0.44], [95.2, 5.43, 1.0017, 3.999, 0.96, 0.45],
      [100.4, 7.78, 1.2649, 1.545, 1.52, 0.64], [93.1, 9.02, 1.3924, 1.547, 1.20, 0.74],
    ];

    function paintPersistentOrbit(nodes, seconds, advance = 0) {
      // The clip settles from 1.54x to 1x at +0.84s. Integrate over the 80ms
      // change of speed, so no particle jumps when the initial burst ends.
      const delta = Math.max(0, Math.min(.08, seconds - .80));
      const fastTime = Math.min(seconds, .80) + delta * (1 - delta / .16);
      const t = seconds - 2.32 + .54 * (fastTime - .84) + advance;
      const spread = 1 - Math.exp(-12.5 * seconds);
      const center = 115.2 + 95 * Math.pow(Math.max(0, 1 - seconds / .18), 2.2);
      const size = 1 + .88 * Math.pow(Math.max(0, 1 - seconds / .3), 1.3);
      for (let i = 0; i < persistentOrbits.length; i++) {
        const [rx, ry, speed, phase, radius] = persistentOrbits[i];
        const angle = phase + speed * t;
        const star = nodes[i];
        star.setAttribute('cx', (center + rx * spread * Math.cos(angle)).toFixed(3));
        star.setAttribute('cy', (12 + ry * spread * Math.sin(angle)).toFixed(3));
        if (seconds < .35 || star.getAttribute('r') !== String(radius)) {
          star.setAttribute('r', String(size * radius));
        }
      }
    }

    function animatePersistentOrbit(svg, fastRef) {
      if (!svg) return;
      const stars = Array.from(svg.children);
      const popup = svg.closest('.' + NS + '-popup');
      const pane = svg.closest('.' + NS + '-pane');
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      let frame = null, started = 0, elapsed = 0, disposed = false;
      // Integrate the extra speed over visible time. Toggling Fast never
      // restarts the entry spread or multiplies the whole elapsed clock.
      let previous = 0, advance = 0, boost = fastRef?.current ? .65 : 0;
      function draw(now) {
        if (disposed || frame === null) return;
        const seconds = elapsed + Math.max(0, now - started) / 1000;
        const dt = Math.max(0, seconds - previous);
        const target = fastRef?.current ? .65 : 0;
        const decay = Math.exp(-dt / .10);
        advance += dt * target + (boost - target) * .10 * (1 - decay);
        boost = target + (boost - target) * decay;
        previous = seconds;
        paintPersistentOrbit(stars, seconds, advance);
        frame = requestAnimationFrame(draw);
      }
      function pause() {
        if (frame === null) return;
        elapsed += Math.max(0, performance.now() - started) / 1000;
        cancelAnimationFrame(frame);
        frame = null;
      }
      function sync() {
        if (disposed) return;
        if (reduced?.matches || document.hidden || popup?.classList.contains('closed') || pane?.classList.contains('hidden')) {
          pause();
          if (reduced?.matches) paintPersistentOrbit(stars, 2.32);
        } else if (frame === null) {
          started = performance.now();
          frame = requestAnimationFrame(draw);
        }
      }
      const observer = new MutationObserver(sync);
      for (const target of [popup, pane]) {
        if (target) observer.observe(target, { attributes: true, attributeFilter: ['class'] });
      }
      document.addEventListener('visibilitychange', sync);
      reduced?.addEventListener('change', sync);
      sync();
      return () => {
        disposed = true;
        pause();
        observer.disconnect();
        document.removeEventListener('visibilitychange', sync);
        reduced?.removeEventListener('change', sync);
      };
    }

    // Isolate hook lifetime from the conditional slider branch. React may
    // re-render on status refresh; the motion clock lives until real unmount.
    function PersistentOrbitLayer({ fast }) {
      const svg = useRef(null), fastRef = useRef(fast);
      useLayoutEffect(() => { fastRef.current = fast; }, [fast]);
      useLayoutEffect(() => animatePersistentOrbit(svg.current, fastRef), []);
      return h('div', { className: NS + '-persistent-drift', 'aria-hidden': true },
        h('svg', { ref: svg, viewBox: '0 0 232 24', preserveAspectRatio: 'xMidYMid slice', fill: 'white' },
          persistentOrbits.map(([rx, ry, , phase, r, opacity], i) => h('circle', {
            key: i, 'data-orbit': i, r, opacity,
            cx: 115.2 + rx * Math.cos(phase), cy: 12 + ry * Math.sin(phase),
          }))));
    }

    function persistentParticles(fast) {
      return h(PersistentOrbitLayer, { fast });
    }

    function persistentSummary(mode, t) {
      const record = mode.record;
      if (mode.failed === 'busy') return t('persistentBusy');
      if (mode.failed) return t('persistentFailed');
      if (mode.pending) return t('busy');
      if (!record || record.phase === 'off' || record.phase === 'armed') return '';
      if (!mode.enabled && !mode.showResult) return '';
      const phase = t('persistent_' + record.phase);
      const next = record.phase === 'resting' && Number.isFinite(record.wakeAt)
        ? new Date(record.wakeAt).toLocaleTimeString([], { hour12: false }) : '';
      return [phase, next].filter(Boolean).join(' · ');
    }

    function persistentButton(mode, canStart, t, holding, handlers) {
      const active = mode.enabled;
      const blocked = !active && (!canStart || !mode.record);
      const label = active ? t('stopPersistent') : t('startPersistent');
      return h('button', {
        className: NS + '-persistent', type: 'button',
        'aria-label': label, 'aria-pressed': active, 'aria-busy': !!mode.pending,
        'aria-disabled': !!mode.pending || blocked,
        title: blocked && !handlers.dragging ? t('noPersistent') : undefined,
        onPointerDown: handlers.down, onPointerMove: handlers.move, onPointerUp: handlers.up,
        onPointerCancel: handlers.cancel, onLostPointerCapture: handlers.cancel,
        onClick: event => { if (!blocked && !mode.pending) handlers.click(event); }
      }, holding ? holdGlyph() : h('svg', { viewBox: '0 0 20 14', width: 16, height: 12, 'aria-hidden': true },
        h('path', { d: 'M10 7C7.5 4.6 6.2 3.5 4.5 3.5a3.5 3.5 0 0 0 0 7C8 10.5 12 3.5 15.5 3.5a3.5 3.5 0 0 1 0 7C13.8 10.5 12.5 9.4 10 7Z',
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.65, strokeLinecap: 'round', strokeLinejoin: 'round' })));
    }
    // The session-scoped input dock is a list above the card. Its anchor has
    // no layout box; only a confirmed running turn can occupy this slot.
    const dockAttribute = 'data-dsh-persistent-response-dock';
    const dockSelector = '[' + dockAttribute + ']';
    function ResponseDock({ responseSessionId, session }) {
      if (!responseSessionId || session?.running !== true) return null;
      return h('div', { [dockAttribute]: responseSessionId, style: { display: 'contents' } });
    }

    // RunningStatus is rendered inside DSH's single ChatFlow slot. Never
    // replace ChatFlow, search other panes, or depend on CSS-module class names.
    const conversationScope = '[data-conversation-content]';
    const runningRow = '[data-chat-running]:not([hidden],[data-holding],[aria-hidden="true"])';
    const responseRows = '[data-chat-flow] > [data-slot="conversation.chat.flow"] > ' + runningRow
      + ', [data-chat-flow] > ' + runningRow;
    function responseTarget(scope, sessionId) {
      if (!scope || !sessionId || scope.getAttribute('data-conversation-session') !== sessionId) return null;
      let target = null;
      for (const row of scope.querySelectorAll(responseRows)) {
        if (row.closest(conversationScope) !== scope) continue;
        // A divider precedes the icon/text group. Decline ambiguous layouts.
        const content = row.querySelector(':scope > span[aria-hidden="true"] + span:last-child');
        const icon = content?.firstElementChild;
        if (target || !icon?.matches('span[aria-hidden="true"]') ||
            !icon.nextElementSibling?.matches('span:not([aria-hidden=true])')) return null;
        target = content;
      }
      return target;
    }

    // Use DSH's own paused/localized clock. Never infer a duration from when
    // the panel was opened or advance a separate timer during a disconnect.
    function responseClock(text) {
      return text?.match(/(?:\d+\s*(?:小时|分|秒|時間|[hmsчмс])\s*)+/u)?.[0].trim() || '';
    }

    function watchResponse(scope, composer, sessionId, publish, refreshOnStart) {
      let target, dock, time;
      const clock = new MutationObserver(tick);
      function tick() {
        const elapsed = responseClock(time?.textContent);
        publish(target && dock ? { sessionId, target, dock, elapsed } : null);
      }
      function update() {
        const next = responseTarget(scope, sessionId);
        const docks = Array.from(composer.querySelectorAll(dockSelector)).filter(node =>
          node.closest(conversationScope) === scope && node.closest('[data-composer-seat]') === composer &&
          node.getAttribute(dockAttribute) === sessionId);
        const nextDock = docks.length === 1 ? docks[0] : null;
        if (next === target && nextDock === dock && next?.children[1] === time) return;
        clock.disconnect();
        target = next;
        dock = nextDock;
        time = next?.children[1];
        if (time && dock) {
          if (refreshOnStart) {
            // One immediate GET upon the native running edge. The picker still
            // owns all polling and arbitrates stale responses and concurrent writes.
            refreshOnStart();
            refreshOnStart = undefined;
          }
          clock.observe(time, { childList: true, characterData: true, subtree: true });
        }
        tick();
      }
      const anchors = '[data-chat-running],' + dockSelector;
      const observer = new MutationObserver(records => {
        if (records.some(change => change.type === 'attributes' ||
            [...change.addedNodes, ...change.removedNodes].some(node => node.nodeType === 1 &&
              (node === target || node.parentElement === target || node.matches(anchors) || node.querySelector(anchors))))) update();
      });
      observer.observe(scope, {
        subtree: true, childList: true, attributes: true,
        attributeFilter: ['data-conversation-session', 'data-holding', 'hidden', 'aria-hidden', dockAttribute]
      });
      update();
      return () => { observer.disconnect(); clock.disconnect(); };
    }

    // The working stroke moves from lower left through the center to upper
    // right. A rounded 22% dash covers about a quarter of the loop with caps.
    const responseLoop = 'M19 9C22.8 5.1 25 2.25 29.6 2.25a6.75 6.75 0 0 1 0 13.5C21.6 15.75 16.4 2.25 8.4 2.25a6.75 6.75 0 0 0 0 13.5C13 15.75 15.2 12.9 19 9Z';
    function useResponseIndicator(rootRef, sessionId, mode, t) {
      const phase = mode.record?.phase;
      const show = mode.enabled && !mode.pending && !mode.failed &&
        (phase === 'working' || phase === 'resting');
      const armed = mode.enabled && !mode.failed && !mode.pending && phase === 'armed';
      const [seat, setSeat] = useState(null);
      useLayoutEffect(() => {
        const root = (show || armed) && rootRef.current;
        const scope = root && root.closest(conversationScope);
        const composer = root && root.closest('[data-composer-seat]');
        if (!scope || !composer || typeof MutationObserver === 'undefined') {
          setSeat(null);
          return;
        }
        return watchResponse(scope, composer, sessionId, setSeat, armed ? mode.owner?.refresh : undefined);
      }, [show, armed, sessionId, rootRef, mode.owner]);
      if (!show || !seat || seat.sessionId !== sessionId) return null;
      const label = t('persistent_' + phase);
      return ReactDOM.createPortal(
        h('div', { className: NS + '-response', 'data-phase': phase },
          h('span', { className: NS + '-response-pill', role: 'status', 'aria-label': t('persistent') + ' · ' + label },
            h('svg', { viewBox: '0 0 38 18', width: 17.5, height: 8.5, fill: 'none', strokeWidth: 3.3, strokeLinecap: 'round', 'aria-hidden': true },
              h('path', { d: responseLoop, stroke: 'currentColor' }),
              phase === 'working' ? h('path', { d: responseLoop, pathLength: 100, strokeDasharray: '22 78', className: NS + '-response-sweep' }) : null),
            h('span', { className: NS + '-response-label' }, label),
            seat.elapsed ? h('span', { className: NS + '-response-time', 'aria-hidden': true }, seat.elapsed) : null),
          // Inert marker scopes the temporary native status suppression to
          // this exact row. Unmount restores the original clock and whale.
          ReactDOM.createPortal(h('span', { hidden: true, className: NS + '-response-origin' }), seat.target)),
        seat.dock);
    }
    const zh = {
      holdPersistent: '继续按住即可启用', persistent: '持续模式', startPersistent: '开启持续模式', stopPersistent: '关闭持续模式',
      noPersistent: '当前会话暂时无法开启持续模式', persistentWarning: '更快消耗使用额度',
      persistentBusy: '请等当前轮次结束后再开启', persistentFailed: '无法确认持续模式状态',
      persistent_working: '处理中', persistent_resting: '等待复查', persistent_completed: '已完成',
      persistent_stopped: '已停止', persistent_blocked: '等待处理', persistent_limit: '已达上限',
      team: '智能体团队协作', teamHelp: '通过共享任务板协调多个智能体；可能增加 Token 开销', teamFailed: '团队协作切换失败', teamDefaultFailed: '当前会话已切换，新会话默认值未确认', teamConfirm: '确认关闭智能体团队协作？', teamWarning: '关闭会停止共享任务工具和团队协调指令，可能影响缓存复用、Token 开销及协作效果。', cancel: '取消', confirm: '确认关闭', choose: '选择模型', effort: '思考等级', fast: '快速模式',
      reset: '重置为默认', warning: '更快消耗使用额度', model: '切换模型', back: '返回',
      loading: '正在加载模型', empty: '没有可用模型', unsupported: '此模型未提供思考等级',
      retry: '重试', busy: '正在切换', failed: '切换失败', unavailable: '此会话不能切换模型'
    };
    const en = {
      holdPersistent: 'Keep holding to enable', persistent: 'Persistent', startPersistent: 'Enable Persistent mode', stopPersistent: 'Disable Persistent mode',
      noPersistent: 'Persistent mode is unavailable in this session', persistentWarning: 'Consumes usage limits faster',
      persistentBusy: 'Finish the current turn first', persistentFailed: 'Could not confirm Persistent status',
      persistent_working: 'Working', persistent_resting: 'Resting', persistent_completed: 'Completed',
      persistent_stopped: 'Stopped', persistent_blocked: 'Blocked', persistent_limit: 'Limit reached',
      team: 'Agent teamwork', teamHelp: 'Coordinate agents with a shared task board; token usage may increase', teamFailed: 'Team mode change failed', teamDefaultFailed: 'Session updated; new-session default not confirmed', teamConfirm: 'Disable agent teamwork?', teamWarning: 'Disabling stops shared task tools and coordination instructions; cache reuse, token usage and collaboration may be affected.', cancel: 'Cancel', confirm: 'Disable', choose: 'Select model', effort: 'Reasoning effort', fast: 'Fast mode',
      reset: 'Reset to default', warning: 'Consumes usage quota faster', model: 'Switch model', back: 'Back',
      loading: 'Loading models', empty: 'No available models', unsupported: 'No reasoning levels for this model',
      retry: 'Retry', busy: 'Switching', failed: 'Selection failed', unavailable: 'Model selection unavailable'
    };
    // Sample every palette at the same positions. As the pointer travels,
    // blend each colour with its neighbour using the actual adapter ladder.
    // The ∞ gesture is separate from the native effort ladder.
    const shadeStops = [0, 32, 46, 63, 74, 85, 100];
    function shadeBetween(a, b, t) {
      const channel = shift => {
        const left = (a >> shift) & 255;
        return Math.round(left + (((b >> shift) & 255) - left) * t);
      };
      return (channel(16) << 16) | (channel(8) << 8) | channel(0);
    }
    function shadeRamp(left, right, label = right) {
      return { label, colors: shadeStops.map(p => shadeBetween(left, right, p / 100)) };
    }
    const shadeMap = {
      off: shadeRamp(0x93e8bd, 0x52c899, 0x508874),
      low: shadeRamp(0x34d399, 0x22c55e),
      medium: shadeRamp(0x2dd4bf, 0x0d9488),
      high: shadeRamp(0x60a5fa, 0x3988f6, 0x3989e9),
      xhigh: shadeRamp(0x0666bf, 0x0666bf, 0x0875d8),
      max: shadeRamp(0xfbbf24, 0xf97316, 0xf59e0b),
      ultra: {
        label: 0x9c4ce3, colors: [0x3065de, 0x7757ee, 0xa450f0, 0x9c4bef, 0x8043e8, 0x6c3ae0, 0x5631d0]
      },
      persistent: {
        label: 0x592e96, colors: [0x473267, 0x7857a8, 0x8963c0, 0x8a5dc7, 0x885bcb, 0x8056bd, 0x7450a5]
      }
    };
    function effortShade(efforts, position, tail) {
      const last = Math.max(0, efforts.length - 1);
      const index = Math.max(0, Math.min(1, position)) * last;
      const start = Math.floor(index);
      const palette = id => id === '@effort-slider/ultra' ? shadeMap.ultra :
        Object.prototype.hasOwnProperty.call(shadeMap, id) ? shadeMap[id] : shadeMap.high;
      const a = palette(efforts[start]?.id);
      const b = start === last ? shadeMap.persistent : palette(efforts[start + 1].id);
      const amount = start === last ? Math.min(1, Math.max(0, tail)) : index - start;
      const mix = (left, right) => '#' + shadeBetween(left, right, amount).toString(16).padStart(6, '0');
      const colors = a.colors.map((color, i) => mix(color, b.colors[i]) + ' ' + shadeStops[i] + '%');
      return {
        label: mix(a.label, b.label), backgroundImage: 'linear-gradient(90deg,' + colors.join(',') + ')',
        opacity: efforts[0]?.id === 'off' && last ? Math.min(1, index) : 1
      };
    }
    const labels = { off: 'Off', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', max: 'Max', ultra: 'Ultra' };
    const labelOf = (effort, id, fallback) => effort?.name || labels[id] || id || fallback || '';

    const styles = `
      .dsh-codex-reasoning-effort-slider-root{position:relative;display:inline-flex;font-family:var(--dsw-font-family);font-size:14px;letter-spacing:0}
      .dsh-codex-reasoning-effort-slider-root *,.dsh-codex-reasoning-effort-slider-popup *{box-sizing:border-box;corner-shape:round}
      .dsh-codex-reasoning-effort-slider-root button,.dsh-codex-reasoning-effort-slider-popup button{font:inherit;cursor:pointer;border:0}
      .dsh-codex-reasoning-effort-slider-trigger{display:inline-flex;align-items:center;gap:5px;max-width:250px;height:28px;padding:0 7px;background:transparent;color:var(--dsw-alias-label-caption);border-radius:8px;font-size:13px!important}
      .dsh-codex-reasoning-effort-slider-trigger:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-trigger>.dsh-codex-reasoning-effort-slider-icon{transition:transform .18s ease}
      .dsh-codex-reasoning-effort-slider-trigger[aria-expanded=true]>.dsh-codex-reasoning-effort-slider-icon{transform:rotate(180deg)}
      .dsh-codex-reasoning-effort-slider-trigger[aria-busy=true]{opacity:.7}
      .dsh-codex-reasoning-effort-slider-caption{display:var(--dsh-composer-model-text-display,inline);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .dsh-codex-reasoning-effort-slider-trigger.ultra .dsh-codex-reasoning-effort-slider-trigger-effort{color:#9c4ce3}
      .dsh-codex-reasoning-effort-slider-trigger-bolt{width:14px;height:16px;flex:none;fill:currentColor;stroke:currentColor;stroke-width:.7;stroke-linejoin:round;color:#3988f6}
      .dsh-codex-reasoning-effort-slider-trigger.ultra .dsh-codex-reasoning-effort-slider-trigger-bolt{color:#9b48eb}
      .dsh-codex-reasoning-effort-slider-compact{display:var(--dsh-composer-model-icon-display,none)}
      .dsh-codex-reasoning-effort-slider-root button:disabled,.dsh-codex-reasoning-effort-slider-popup button:disabled{cursor:default;opacity:.5}
      .dsh-codex-reasoning-effort-slider-root button:focus-visible,.dsh-codex-reasoning-effort-slider-popup button:focus-visible,.dsh-codex-reasoning-effort-slider-rail:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px}
      .dsh-codex-reasoning-effort-slider-popup{-webkit-app-region:no-drag;font-family:var(--dsw-font-family);font-size:14px;letter-spacing:0;position:fixed;bottom:var(--dsh-codex-reasoning-effort-slider-bottom,40px);left:var(--dsh-codex-reasoning-effort-slider-left,12px);width:272px;max-width:calc(100vw - 24px);height:var(--dsh-codex-reasoning-effort-slider-height,104px);max-height:calc(100vh - var(--dsh-codex-reasoning-effort-slider-bottom,40px) - 12px);padding:0;background:linear-gradient(var(--dsw-specific-menu,transparent),var(--dsw-specific-menu,transparent)),var(--dsw-alias-bg-layer-2,#24262d);border-radius:14px;box-shadow:var(--dsw-elevation-panel);backdrop-filter:var(--dsw-menu-backdrop-filter);z-index:1100;transform-origin:bottom left;transition:opacity .18s ease,transform .18s ease,height .2s cubic-bezier(.2,.8,.2,1),visibility 0s}
      .dsh-codex-reasoning-effort-slider-popup.closed{opacity:0;pointer-events:none;visibility:hidden;transform:translateY(5px) scale(.98);transition-delay:0s,0s,0s,.18s}
      .dsh-codex-reasoning-effort-slider-pane{position:absolute;left:0;right:0;bottom:0;opacity:1;transform:translateY(0);transition:opacity .14s ease,transform .2s ease,visibility 0s}
      .dsh-codex-reasoning-effort-slider-pane.hidden{opacity:0;pointer-events:none;visibility:hidden;transform:translateY(5px);transition-delay:0s,0s,.14s}
      .dsh-codex-reasoning-effort-slider-main{height:104px}
      .dsh-codex-reasoning-effort-slider-main.with-team{height:144px}
      .dsh-codex-reasoning-effort-slider-team-row{position:absolute;left:8px;right:8px;bottom:3px;height:34px;padding:0 4px;border-radius:var(--dsw-radius-md);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;font-weight:400;line-height:20px;color:var(--dsw-alias-label-primary)}
      .dsh-codex-reasoning-effort-slider-team-row::before{content:'';position:absolute;top:-4px;left:4px;right:4px;height:1px;background:var(--dsw-alias-border-l2);pointer-events:none}
      .dsh-codex-reasoning-effort-slider-team-row .dsh-codex-reasoning-effort-slider-team-switch{position:static;flex:none}
      .dsh-codex-reasoning-effort-slider-team-switch::after{content:'';position:absolute;inset:0;border-radius:var(--dsw-radius-md)}
      .dsh-codex-reasoning-effort-slider-team-row:has(.dsh-codex-reasoning-effort-slider-team-switch:not(:disabled)):hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-team-label{display:inline-flex;align-items:center;gap:6px;min-width:0}
      .dsh-codex-reasoning-effort-slider-team-icon{display:inline-flex;flex:none;align-items:center;color:var(--dsw-alias-label-primary);margin-left:5px;vertical-align:middle}
      .dsh-codex-reasoning-effort-slider-team-warning{font-size:14px;line-height:1.6}

      .dsh-codex-reasoning-effort-slider-icon{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
      .dsh-codex-reasoning-effort-slider-small{width:14px;height:14px}
      .dsh-codex-reasoning-effort-slider-tool{position:absolute;top:7px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;padding:0;background:transparent;border-radius:8px;color:var(--dsw-alias-label-caption)}
      .dsh-codex-reasoning-effort-slider-tool:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-fast{left:7px}.dsh-codex-reasoning-effort-slider-reset{right:7px}
      .dsh-codex-reasoning-effort-slider-tool>.dsh-codex-reasoning-effort-slider-icon{width:16px;height:16px}
      .dsh-codex-reasoning-effort-slider-fast.active{color:#3988f6}.dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-fast.active{color:#9b48eb}
      .dsh-codex-reasoning-effort-slider-bolt{width:15px;height:17px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round}
      .dsh-codex-reasoning-effort-slider-fast.active .dsh-codex-reasoning-effort-slider-bolt{fill:currentColor;stroke-width:.7}
      .dsh-codex-reasoning-effort-slider-model-link{position:absolute;left:43px;right:43px;top:8px;height:42px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 4px;background:transparent;border-radius:5px;transition:opacity .2s ease}
      .dsh-codex-reasoning-effort-slider-model-link:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-heading{display:flex;gap:3px;justify-content:center;align-items:center;max-width:100%;height:20px;color:#3989e9;font-size:14px;line-height:20px}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-heading{color:#9c4ce3}
      .dsh-codex-reasoning-effort-slider-model .dsh-codex-reasoning-effort-slider-icon{width:10px;height:10px;color:var(--dsw-alias-label-caption)}
      .dsh-codex-reasoning-effort-slider-model-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .dsh-codex-reasoning-effort-slider-model{display:flex;align-items:center;justify-content:center;gap:3px;max-width:100%;height:18px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .dsh-codex-reasoning-effort-slider-tool,.dsh-codex-reasoning-effort-slider-warning{transition:opacity .2s ease}
      .dsh-codex-reasoning-effort-slider-warning{position:absolute;left:29px;right:29px;top:20px;text-align:center;line-height:18px;font-size:13px;opacity:0;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-warning span{display:inline-block;background:linear-gradient(90deg,#a965dd 0%,#a965dd 42%,#653780 50%,#a965dd 58%,#a965dd 100%);background-size:300% 100%;background-position:0% 0;background-clip:text;-webkit-background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-model-link,.dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-tool{opacity:0;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-warning{opacity:1}
      .dsh-codex-reasoning-effort-slider-popup.message .dsh-codex-reasoning-effort-slider-warning span{animation:dsh-codex-reasoning-effort-slider-sweep 1.1s linear .2s 1 both}
      @keyframes dsh-codex-reasoning-effort-slider-sweep{from{background-position:100% 0}to{background-position:0% 0}}
      .dsh-codex-reasoning-effort-slider-rail{position:absolute;left:12px;right:12px;top:65px;height:26px;border-radius:16px;background:var(--dsw-alias-border-l2);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-user-drag:none;-webkit-app-region:no-drag;cursor:grab}
      .dsh-codex-reasoning-effort-slider-rail.dragging{cursor:grabbing}.dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob{transition:none}
      /* 填充色块只保留左端圆角，右端直角：一直伸到手柄正下方，不与手柄拼出两个圆角接缝 */
      .dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-sparks{position:absolute;inset:0 auto 0 0;width:calc((100% - 26px)*var(--dsh-codex-reasoning-effort-slider-pos,0) + 26px);border-radius:16px;overflow:hidden;pointer-events:none;transition:width .18s cubic-bezier(.2,.8,.2,1)}
      .dsh-codex-reasoning-effort-slider-fill{background:#3988f6;overflow:hidden}.dsh-codex-reasoning-effort-slider-rail[data-effort="max"] .dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-rail[data-effort="max"] .dsh-codex-reasoning-effort-slider-sparks{border-radius:16px}.dsh-codex-reasoning-effort-slider-rail[data-effort="low"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#34d399 0%,#22c55e 100%)}.dsh-codex-reasoning-effort-slider-rail[data-effort="medium"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#2dd4bf 0%,#0d9488 100%)}.dsh-codex-reasoning-effort-slider-rail[data-effort="high"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#60a5fa 0%,#3988f6 100%)}.dsh-codex-reasoning-effort-slider-rail[data-effort="xhigh"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#a78bfa 0%,#7c3aed 100%)}.dsh-codex-reasoning-effort-slider-popup[data-effort="low"] .dsh-codex-reasoning-effort-slider-heading{color:#22c55e}.dsh-codex-reasoning-effort-slider-popup[data-effort="medium"] .dsh-codex-reasoning-effort-slider-heading{color:#0d9488}.dsh-codex-reasoning-effort-slider-popup[data-effort="high"] .dsh-codex-reasoning-effort-slider-heading{color:#3989e9}.dsh-codex-reasoning-effort-slider-popup[data-effort="xhigh"] .dsh-codex-reasoning-effort-slider-heading{color:#7c3aed}.dsh-codex-reasoning-effort-slider-trigger[data-effort="low"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#22c55e}.dsh-codex-reasoning-effort-slider-trigger[data-effort="medium"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#0d9488}.dsh-codex-reasoning-effort-slider-trigger[data-effort="high"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#3989e9}.dsh-codex-reasoning-effort-slider-trigger[data-effort="xhigh"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#7c3aed}
      /* 手柄宽度 30，15px 刚好压到第一格；Off 档再压掉这半格，左端不留蓝色残影 */
      .dsh-codex-reasoning-effort-slider-rail[data-effort="off"] .dsh-codex-reasoning-effort-slider-fill{width:0;opacity:0}
      /* 运行中（runActive）思考档位被钉在本次回合的请求上，此时立刻提交会让已保存的历史与请求档位错配 */
      .dsh-codex-reasoning-effort-slider-rail[data-locked]{cursor:not-allowed}
      .dsh-codex-reasoning-effort-slider-popup.locked .dsh-codex-reasoning-effort-slider-knob{cursor:not-allowed}
      .dsh-codex-reasoning-effort-slider-fill:after{content:"";position:absolute;inset:-12px -24px;border-radius:28px;background:linear-gradient(95deg,#3065de 0%,#7757ee 32%,#b052f1 53%,#7d42e7 76%,#5631d0 100%);filter:blur(5px);opacity:0;mask-image:linear-gradient(90deg,transparent 0%,#000 22%,#000 78%,transparent 100%);-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 22%,#000 78%,transparent 100%);transform:translateX(42%);transform-origin:right center;transition:transform 1.8s cubic-bezier(.16,1,.3,1),opacity 1.25s ease,filter 1.8s ease}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-fill:after{opacity:.9;transform:translateX(0)}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-fill:before{content:"";position:absolute;inset:-10px -40px;background:linear-gradient(100deg,transparent 18%,#ffffff08 35%,#ffffff30 48%,#ffffff06 66%,transparent 84%);animation:dsh-codex-reasoning-effort-slider-shimmer 4.5s ease-in-out infinite alternate;z-index:1}
      @keyframes dsh-codex-reasoning-effort-slider-colorflow{from{background-position:0 0}to{background-position:100% 0}}
      @keyframes dsh-codex-reasoning-effort-slider-shimmer{from{transform:translateX(-45%)}to{transform:translateX(45%)}}
      .dsh-codex-reasoning-effort-slider-sparks{opacity:0;transition:width .18s cubic-bezier(.2,.8,.2,1),opacity .25s ease}
      .dsh-codex-reasoning-effort-slider-popup.fast-mode .dsh-codex-reasoning-effort-slider-sparks{opacity:1;transition-delay:0s,.18s}
      .dsh-codex-reasoning-effort-slider-popup.ultra .dsh-codex-reasoning-effort-slider-sparks{opacity:1}
      .dsh-codex-reasoning-effort-slider-popup[data-effort="max"] .dsh-codex-reasoning-effort-slider-sparks{opacity:1}
      .dsh-codex-reasoning-effort-slider-rail[data-effort="max"] .dsh-codex-reasoning-effort-slider-fill{background:linear-gradient(90deg,#fbbf24 0%,#f97316 100%)}
      .dsh-codex-reasoning-effort-slider-popup[data-effort="max"] .dsh-codex-reasoning-effort-slider-heading{color:#f59e0b}
      .dsh-codex-reasoning-effort-slider-trigger[data-effort="max"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:#f59e0b}
      .dsh-codex-reasoning-effort-slider-sparks-track{position:absolute;top:0;left:0;display:flex;max-width:none;will-change:transform;animation:dsh-codex-reasoning-effort-slider-sparkdrift var(--dsh-codex-reasoning-effort-slider-spark-duration,2.75s) linear infinite}
      .dsh-codex-reasoning-effort-slider-particles{display:block;flex:none;max-width:none}
      .dsh-codex-reasoning-effort-slider-popup.closed .dsh-codex-reasoning-effort-slider-sparks-track,
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=on] .dsh-codex-reasoning-effort-slider-sparks-track,
      .dsh-codex-reasoning-effort-slider-pane.hidden .dsh-codex-reasoning-effort-slider-sparks-track{animation-play-state:paused}
      @keyframes dsh-codex-reasoning-effort-slider-sparkdrift{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}
      .dsh-codex-reasoning-effort-slider-knob{position:absolute;z-index:2;left:calc((100% - 26px)*var(--dsh-codex-reasoning-effort-slider-pos,0));top:0;width:26px;height:26px;border-radius:50%;background:linear-gradient(180deg,#ffffff 0%,#eef0f3 100%);box-shadow:0 1px 3px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.9);border:1px solid rgba(0,0,0,.22);pointer-events:none;cursor:grab;transform:scale(1);transition:left .18s cubic-bezier(.2,.8,.2,1),transform .14s ease}
      .dsh-codex-reasoning-effort-slider-rail:hover .dsh-codex-reasoning-effort-slider-knob,.dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob{transform:none;box-shadow:0 1px 3px rgba(0,0,0,.35),0 0 0 3px rgba(255,255,255,.22)}
      .dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-knob{cursor:grabbing}
      .dsh-codex-reasoning-effort-slider-burst{position:absolute;left:calc(100% - 39px);top:-13px;width:52px;height:52px;pointer-events:none;z-index:4}
      .dsh-codex-reasoning-effort-slider-tooltip{position:absolute;bottom:calc(100% + 4px);padding:6px 9px;white-space:nowrap;background:linear-gradient(var(--dsw-specific-menu,transparent),var(--dsw-specific-menu,transparent)),var(--dsw-alias-bg-layer-2,#24262d);box-shadow:0 8px 24px rgba(0,0,0,.45);border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.14));border-radius:8px;font-size:12px;line-height:18px;text-align:center;color:var(--dsw-alias-label-primary);opacity:0;pointer-events:none;transition:opacity .12s;z-index:130}
      .dsh-codex-reasoning-effort-slider-tooltip span{color:var(--dsw-alias-label-secondary)}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip span{display:block}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip span:first-child{color:var(--dsw-alias-label-primary)}
      .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip{left:50%;transform:translateX(-50%)}.dsh-codex-reasoning-effort-slider-reset .dsh-codex-reasoning-effort-slider-tooltip{right:-15px}
      .dsh-codex-reasoning-effort-slider-tool:hover .dsh-codex-reasoning-effort-slider-tooltip,.dsh-codex-reasoning-effort-slider-tool:focus-visible .dsh-codex-reasoning-effort-slider-tooltip{opacity:1}
      .dsh-codex-reasoning-effort-slider-models{height:100%;padding:5px;overflow:auto;overscroll-behavior:contain}
      .dsh-codex-reasoning-effort-slider-menu-title{display:flex;align-items:center;justify-content:space-between;height:24px;padding:0 8px;color:var(--dsw-alias-label-caption);font-size:12px}
      .dsh-codex-reasoning-effort-slider-menu-back{display:flex;align-items:center;justify-content:center;flex:none;width:22px;height:22px;padding:0;border-radius:5px;background:transparent;color:inherit}
      .dsh-codex-reasoning-effort-slider-menu-back:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-group{height:22px;padding:3px 8px;color:var(--dsw-alias-label-secondary);font-size:11px}
      .dsh-codex-reasoning-effort-slider-option{width:100%;height:30px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:0 8px;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font-size:13px!important}
      .dsh-codex-reasoning-effort-slider-option:hover,.dsh-codex-reasoning-effort-slider-option:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}
      .dsh-codex-reasoning-effort-slider-option-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:19px}
      .dsh-codex-reasoning-effort-slider-status{padding:8px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px}
      .dsh-codex-reasoning-effort-slider-error{position:absolute;top:7px;left:37px;right:37px;display:flex;align-items:center;gap:4px;padding:3px 5px;max-height:48px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-state-error-primary);border-radius:5px;z-index:5}
      .dsh-codex-reasoning-effort-slider-error-text{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
      .dsh-codex-reasoning-effort-slider-sr{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
      .dsh-codex-reasoning-effort-slider-noeffort{position:absolute;top:65px;left:12px;right:12px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary)}
      /* The picker grows from a 191px rail and separate 28px switch to a
         232px track. dsh-codex-reasoning-effort-slider is expanded by build-client to the plugin NS. */
      .dsh-codex-reasoning-effort-slider-popup,.dsh-codex-reasoning-effort-slider-root{
        --persist-ink:color-mix(in srgb,var(--dsw-alias-label-primary,#111) 40%,#8b47f3);
        --persist-gray:color-mix(in srgb,var(--dsw-alias-label-primary,#111) 10%,transparent);
      }
      .dsh-codex-reasoning-effort-slider-popup{width:256px;border-radius:16px;background:var(--dsw-alias-bg-layer-2,#fff);backdrop-filter:none;
        box-shadow:0 0 0 .75px var(--dsw-alias-border-l1,#0002),0 10px 24px -6px #0002,0 2px 5px #00000005}
      .dsh-codex-reasoning-effort-slider-main{height:98px}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-menu-title{width:100%;justify-content:flex-start;cursor:pointer;
        background:none;border:0;text-align:left;font-family:inherit;font-weight:400}
      .dsh-codex-reasoning-effort-slider-menu-title:focus-visible{outline:2px solid var(--persist-ink);outline-offset:-2px}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-heading{line-height:20px;font-size:14px;font-weight:450;transition:color .22s}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-model{display:flex;align-items:center;line-height:18px;gap:1px;max-width:100%}
      .dsh-codex-reasoning-effort-slider-model .dsh-codex-reasoning-effort-slider-icon{width:11px;height:11px;stroke-width:2}
      .dsh-codex-reasoning-effort-slider-model-name,.dsh-codex-reasoning-effort-slider-persistent-status{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-model-link:disabled,.dsh-codex-reasoning-effort-slider-popup[data-persistent=on] .dsh-codex-reasoning-effort-slider-tool:disabled{opacity:1;background:none}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-fast{left:6px}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-tooltip{left:0;transform:none}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-reset .dsh-codex-reasoning-effort-slider-tooltip{right:0}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-tool:disabled .dsh-codex-reasoning-effort-slider-tooltip{display:none}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-fast:not(.active){color:var(--dsw-alias-label-primary)}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-fast.active .dsh-codex-reasoning-effort-slider-bolt{fill:currentColor}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-bolt{width:14px;height:14px}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-reset{right:4px}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-reset .dsh-codex-reasoning-effort-slider-icon{width:14px;height:14px}
      .dsh-codex-reasoning-effort-slider-trigger[aria-expanded=true]{background:var(--persist-gray)}
      .dsh-codex-reasoning-effort-slider-trigger[aria-expanded=true]>.dsh-codex-reasoning-effort-slider-icon{transform:none}
      .dsh-codex-reasoning-effort-slider-root .dsh-codex-reasoning-effort-slider-trigger{border-radius:20px;color:var(--dsw-alias-label-primary);font-size:14px!important;padding:0 10px}
      .dsh-codex-reasoning-effort-slider-trigger .dsh-codex-reasoning-effort-slider-trigger-effort,.dsh-codex-reasoning-effort-slider-trigger>.dsh-codex-reasoning-effort-slider-icon{color:var(--dsw-alias-label-caption)}
      .dsh-codex-reasoning-effort-slider-trigger .dsh-codex-reasoning-effort-slider-trigger-effort{transition:color .22s}
      .dsh-codex-reasoning-effort-slider-trigger[data-effort="xhigh"] .dsh-codex-reasoning-effort-slider-trigger-effort{color:var(--dsw-alias-label-caption)}
      .dsh-codex-reasoning-effort-slider-trigger[data-persistent="on"] .dsh-codex-reasoning-effort-slider-trigger-effort,.dsh-codex-reasoning-effort-slider-popup[data-persistent="on"] .dsh-codex-reasoning-effort-slider-heading{
        color:var(--persist-ink);font-weight:550}
      .dsh-codex-reasoning-effort-slider-trigger[data-persistent="on"] .dsh-codex-reasoning-effort-slider-trigger-effort{font-weight:500}
      .dsh-codex-reasoning-effort-slider-rail{top:60px;right:53px;height:24px;background:var(--persist-gray);transition:right .34s cubic-bezier(.22,.8,.2,1),background .25s}
      .dsh-codex-reasoning-effort-slider-popup[data-effort="xhigh"][data-persistent="off"] .dsh-codex-reasoning-effort-slider-heading{color:#0875d8}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-rail[data-effort="xhigh"] .dsh-codex-reasoning-effort-slider-fill{background:#0666bf}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-knob{top:-1px;background:#fff;box-shadow:0 0 0 .6px #0001,0 1px 3px #0002;border:none}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-noeffort{top:63px;right:53px}
      /* Contain the entire animated stack below the real button. Positioning
         alone allows a transformed particle layer to paint over the glyph. */
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-rail{isolation:isolate;z-index:0}
      .dsh-codex-reasoning-effort-slider-persistent{position:absolute;right:12px;top:58px;width:28px;height:28px;z-index:2;box-sizing:border-box;display:grid;place-items:center;
        border-radius:50%;padding:0;color:var(--dsw-alias-label-primary,#111);background:var(--persist-gray);
        box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l1,#0001);transition:background .2s,color .2s,box-shadow .2s}
      .dsh-codex-reasoning-effort-slider-persistent[aria-pressed=true]{color:#592d96;background:#fff;box-shadow:0 0 0 .65px #d6d6dd,0 1px 2px #0002}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-persistent[aria-disabled=true]{cursor:not-allowed;opacity:.48}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-persistent[aria-busy=true]{cursor:progress;opacity:.72}
      .dsh-codex-reasoning-effort-slider-persistent:hover:not([aria-disabled=true]){box-shadow:0 0 0 2px color-mix(in srgb,var(--persist-ink) 32%,transparent)}
      .dsh-codex-reasoning-effort-slider-popup .dsh-codex-reasoning-effort-slider-persistent:focus-visible{outline:2px solid var(--persist-ink);outline-offset:3px}
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=on] .dsh-codex-reasoning-effort-slider-rail{
        right:12px;cursor:default;pointer-events:none;overflow:hidden;transition:none;
        clip-path:inset(0 14px 0 0)}
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=on] .dsh-codex-reasoning-effort-slider-rail>:not(.dsh-codex-reasoning-effort-slider-persistent-drift){
        opacity:0;transition:opacity .14s ease;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-persistent-drift{position:absolute;inset:0;z-index:5;pointer-events:none;
        background:linear-gradient(90deg,#473267 0%,#7857a8 32%,#8963c0 46%,#8a5dc7 63%,#885bcb 74%,#8056bd 85%,#7450a5 100%);
        animation:dsh-codex-reasoning-effort-slider-orbit-in .16s ease-out both}
      .dsh-codex-reasoning-effort-slider-persistent-drift svg{display:block;width:100%;height:100%}
      .dsh-codex-reasoning-effort-slider-popup[data-warning=true] .dsh-codex-reasoning-effort-slider-persistent[aria-pressed=true]::before{
        content:"";position:absolute;inset:0;border:1px solid currentColor;border-radius:50%;pointer-events:none;
        opacity:0;animation:dsh-codex-reasoning-effort-slider-orbit-press .24s ease-out}
      @keyframes dsh-codex-reasoning-effort-slider-orbit-in{from{opacity:0}to{opacity:1}}
      @keyframes dsh-codex-reasoning-effort-slider-orbit-press{0%{opacity:.6;transform:scale(.98)}40%{opacity:.48;transform:scale(1.38)}100%{opacity:0;transform:scale(1.54)}}
      .dsh-codex-reasoning-effort-slider-persistent-status{max-width:100%;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
      .dsh-codex-reasoning-effort-slider-persistent-status[role=alert]{color:var(--dsw-alias-state-error-primary,#c04335)}
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=on] .dsh-codex-reasoning-effort-slider-model-link{left:24px;right:24px}
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=on] .dsh-codex-reasoning-effort-slider-fast.active{color:#3988f6}
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=on] .dsh-codex-reasoning-effort-slider-fast .dsh-codex-reasoning-effort-slider-bolt{fill:currentColor;stroke-width:.7}
      .dsh-codex-reasoning-effort-slider-popup[data-warning=true] .dsh-codex-reasoning-effort-slider-persistent-status{font-weight:500;animation:dsh-codex-reasoning-effort-slider-hint 1.6s ease both}
      @keyframes dsh-codex-reasoning-effort-slider-hint{0%,100%{opacity:0;transform:translateY(2px)}16%,86%{opacity:1;transform:translateY(0)}}
      @media(prefers-reduced-motion:reduce){
        .dsh-codex-reasoning-effort-slider-popup,.dsh-codex-reasoning-effort-slider-popup *,.dsh-codex-reasoning-effort-slider-popup *::before,.dsh-codex-reasoning-effort-slider-popup *::after,.dsh-codex-reasoning-effort-slider-trigger *{
          animation:none!important;transition:none!important}
      }
      [data-chat-running]:has(> span:last-child > .dsh-codex-reasoning-effort-slider-response-origin){display:none}
      .dsh-codex-reasoning-effort-slider-response{
        display:flex;align-self:center;justify-content:center;width:fit-content;max-width:100%;flex:none;
        margin:0 auto max(0px,calc(8.5px - var(--dsh-composer-stack-gap,6px)));pointer-events:none}
      .dsh-codex-reasoning-effort-slider-response-pill{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;
        height:37.5px;min-width:130.5px;padding:0 13px;white-space:nowrap;border-radius:999px;
        background:#fff;color:#171717;border:1px solid #e6e6e6;font:500 14px/1 var(--dsw-font-family);
        box-shadow:0 1px 4px #00000014;animation:dsh-codex-reasoning-effort-slider-response-enter .22s ease-out both}
      .dsh-codex-reasoning-effort-slider-response-pill svg{display:block;flex:none;color:#ac99c7;margin-right:9px}
      .dsh-codex-reasoning-effort-slider-response-sweep{stroke:#552d8b;animation:dsh-codex-reasoning-effort-slider-response-motion 2s linear infinite}
      @keyframes dsh-codex-reasoning-effort-slider-response-motion{from{stroke-dashoffset:42}to{stroke-dashoffset:-58}}
      @keyframes dsh-codex-reasoning-effort-slider-response-enter{from{transform:translateY(4px);opacity:0}to{transform:none;opacity:1}}
      .dsh-codex-reasoning-effort-slider-response-time{margin-left:10px;color:#777;font-weight:400;font-variant-numeric:tabular-nums}
      .dsh-codex-reasoning-effort-slider-response[data-phase=resting] .dsh-codex-reasoning-effort-slider-response-pill{color:#606060}
      .dsh-codex-reasoning-effort-slider-response[data-phase=resting] svg{color:#707070}
      body[data-ds-dark-theme] .dsh-codex-reasoning-effort-slider-response-pill{background:#262626;border-color:#313131;color:#ededed;box-shadow:0 1px 5px #0002}
      body[data-ds-dark-theme] .dsh-codex-reasoning-effort-slider-response-pill svg{color:#705792}
      body[data-ds-dark-theme] .dsh-codex-reasoning-effort-slider-response-sweep{stroke:#b48bf8}
      body[data-ds-dark-theme] .dsh-codex-reasoning-effort-slider-response-time{color:#a6a6a6}
      body[data-ds-dark-theme] .dsh-codex-reasoning-effort-slider-response[data-phase=resting] svg,
      body[data-ds-dark-theme] .dsh-codex-reasoning-effort-slider-response[data-phase=resting] .dsh-codex-reasoning-effort-slider-response-pill{color:#aaa}
      @media(prefers-reduced-motion:reduce){.dsh-codex-reasoning-effort-slider-response-pill,.dsh-codex-reasoning-effort-slider-response-sweep{animation:none}}
      @media(forced-colors:active){.dsh-codex-reasoning-effort-slider-response-pill svg{color:CanvasText}.dsh-codex-reasoning-effort-slider-response-sweep{stroke:Highlight}}
      .dsh-codex-reasoning-effort-slider-main>.dsh-codex-reasoning-effort-slider-merge-bridge{
        position:absolute;right:6px;top:50px;width:80px;height:44px;max-width:none;overflow:visible;
        pointer-events:none;z-index:1;filter:drop-shadow(0 1px 1px #0002)}
      .dsh-codex-reasoning-effort-slider-merge-bridge *,.dsh-codex-reasoning-effort-slider-hold-glyph{pointer-events:none}
      :is(.dsh-codex-reasoning-effort-slider-popup,.dsh-codex-reasoning-effort-slider-main):is([data-joining=in],[data-joining=out]) .dsh-codex-reasoning-effort-slider-persistent{
        color:#69696d;background:transparent;box-shadow:none;opacity:1;transition:none;cursor:grabbing}
      :is(.dsh-codex-reasoning-effort-slider-popup,.dsh-codex-reasoning-effort-slider-main)[data-holding=true] .dsh-codex-reasoning-effort-slider-persistent{color:#592d96}
      .dsh-codex-reasoning-effort-slider-hold-progress{stroke-dashoffset:1;animation:dsh-codex-reasoning-effort-slider-trace var(--hold-ms,1000ms) linear both}
      @keyframes dsh-codex-reasoning-effort-slider-trace{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}

      /* Animate only the white base. Never move the actual hit target or
         scale its icon, and avoid a second click pulse during the merge. */
      :is(.dsh-codex-reasoning-effort-slider-popup,.dsh-codex-reasoning-effort-slider-main)[data-snapping=true] .dsh-codex-reasoning-effort-slider-merge-bridge{visibility:hidden}
      :is(.dsh-codex-reasoning-effort-slider-popup,.dsh-codex-reasoning-effort-slider-main)[data-snapping=true] .dsh-codex-reasoning-effort-slider-persistent[aria-pressed=true]{
        color:#592d96;isolation:isolate;background:transparent;box-shadow:none;opacity:1;transition:none}
      :is(.dsh-codex-reasoning-effort-slider-popup,.dsh-codex-reasoning-effort-slider-main)[data-snapping=true] .dsh-codex-reasoning-effort-slider-persistent[aria-pressed=true]::before{visibility:hidden}
      :is(.dsh-codex-reasoning-effort-slider-popup,.dsh-codex-reasoning-effort-slider-main)[data-snapping=true] .dsh-codex-reasoning-effort-slider-persistent[aria-pressed=true]::after{
        content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:white;border-radius:50%;
        box-shadow:0 0 0 .65px #d6d6dd,0 1px 2px #0002;
        animation:dsh-codex-reasoning-effort-slider-merge-snap .28s cubic-bezier(.28,.05,.22,1) both}
      @keyframes dsh-codex-reasoning-effort-slider-merge-snap{
        0%{transform:translateX(-11px) scale(1.74,1.10)}
        36%{transform:translateX(-1px) scale(1.27,1.26)}
        73%{transform:translateX(.4px) scale(.96,.97)}
        100%{transform:none}}
      @media(prefers-reduced-motion:reduce){
        .dsh-codex-reasoning-effort-slider-hold-progress,.dsh-codex-reasoning-effort-slider-persistent::after{animation:none!important}
      }
      /* Colours come from the continuous pointer position. Keep the Ultra
         shimmer and sparkles, but do not layer a second discrete hue over it. */
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=off] .dsh-codex-reasoning-effort-slider-rail .dsh-codex-reasoning-effort-slider-fill::after{display:none}
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=off] .dsh-codex-reasoning-effort-slider-rail.dragging .dsh-codex-reasoning-effort-slider-fill{
        width:calc((100% - 26px)*var(--dsh-codex-reasoning-effort-slider-pos,0) + 26px);
        opacity:var(--dsh-codex-reasoning-effort-slider-reveal,1);transition:none}
      .dsh-codex-reasoning-effort-slider-popup[data-scrubbing=true] .dsh-codex-reasoning-effort-slider-heading,
      .dsh-codex-reasoning-effort-slider-trigger[data-scrubbing=true] .dsh-codex-reasoning-effort-slider-trigger-effort{transition:none}
      .dsh-codex-reasoning-effort-slider-popup[data-scrubbing=true] .dsh-codex-reasoning-effort-slider-persistent[aria-disabled=true]{
        opacity:1;cursor:grabbing}

      .dsh-codex-reasoning-effort-slider-persistent{touch-action:none;user-select:none;-webkit-user-select:none}
      .dsh-codex-reasoning-effort-slider-popup[data-joining] .dsh-codex-reasoning-effort-slider-rail{transition:none;overflow:visible;background:none}
      .dsh-codex-reasoning-effort-slider-popup[data-joining] .dsh-codex-reasoning-effort-slider-rail :is(.dsh-codex-reasoning-effort-slider-knob,.dsh-codex-reasoning-effort-slider-burst){visibility:hidden}
      .dsh-codex-reasoning-effort-slider-popup[data-joining][data-persistent=off] .dsh-codex-reasoning-effort-slider-rail :is(.dsh-codex-reasoning-effort-slider-fill,.dsh-codex-reasoning-effort-slider-sparks){
        width:calc(100% - 5px + var(--dsh-codex-reasoning-effort-slider-advance));border-radius:16px;transition:none}
      .dsh-codex-reasoning-effort-slider-popup[data-joining=out][data-persistent=on] .dsh-codex-reasoning-effort-slider-rail{
        overflow:hidden;clip-path:inset(0 calc(14px + var(--dsh-codex-reasoning-effort-slider-pull)) 0 0)}
      .dsh-codex-reasoning-effort-slider-popup[data-split=true] .dsh-codex-reasoning-effort-slider-rail{transition:none;pointer-events:none}
      .dsh-codex-reasoning-effort-slider-popup[data-split=true]:not([data-joining]) .dsh-codex-reasoning-effort-slider-persistent{
        color:var(--dsw-alias-label-primary);background:var(--persist-gray);box-shadow:none;transition:none}
      .dsh-codex-reasoning-effort-slider-popup[data-joining] .dsh-codex-reasoning-effort-slider-persistent:before{display:none}
      .dsh-codex-reasoning-effort-slider-popup[data-holding=true] .dsh-codex-reasoning-effort-slider-heading{color:var(--persist-ink)}
      .dsh-codex-reasoning-effort-slider-popup[data-scrubbing=true] .dsh-codex-reasoning-effort-slider-main{cursor:grabbing;user-select:none}
      .dsh-codex-reasoning-effort-slider-popup[data-scrubbing=true] .dsh-codex-reasoning-effort-slider-sparks{transition:none}

      /* Ultra is white in either theme, including the detached return preview.
         Leave the bridge, snap animation and active purple glyph untouched. */
      .dsh-codex-reasoning-effort-slider-popup[data-persistent=off][data-effort=ultra]:not([data-joining]) .dsh-codex-reasoning-effort-slider-persistent{
        background:#fff;color:#69696d}
    `;
    // A 240px tile spans even the widest 232px picker. A second identical
    // tile provides seamless wrapping. Only the enclosing mask changes size.
    const sparkTileWidth = 240;
    const sparkTileHeight = 24;
    const sparkBaseSeconds = 2.75;
    function normalSparkDrift(track) {
      for (const surface of track.children) {
        const context = surface.getContext('2d');
        context.clearRect(0, 0, surface.width, surface.height);
        context.fillStyle = '#fff';
        particleSeeds.forEach(([px, py], i) => {
          const phase = i * 2.39;
          const x = px * sparkTileWidth / 346;
          const y = (py + Math.cos(phase) * .55) * sparkTileHeight / 36;
          const radius = (i % 7 === 0 ? 2.1 : i % 4 === 0 ? 1.55 : 1.1) * sparkTileHeight / 36;
          context.globalAlpha = .62 + .26 * (.5 + .5 * Math.sin(phase * 1.1));
          context.beginPath();
          context.arc(x * 2, y * 2, radius * 2, 0, Math.PI * 2);
          context.fill();
        });
        context.globalAlpha = 1;
      }
      // Retiming animation-duration on each pointer movement resets the
      // compositor phase. Retain the animation and change its playback rate.
      let animation, lastSpeed;
      return speed => {
        if (speed === lastSpeed) return;
        lastSpeed = speed;
        if (!animation || animation.playState === 'idle') {
          animation = track.getAnimations?.().find(a => a.animationName === NS + '-sparkdrift');
        }
        if (animation?.updatePlaybackRate) {
          animation.updatePlaybackRate(speed * sparkBaseSeconds / sparkTileWidth);
        } else {
          const seconds = speed > .5 ? sparkTileWidth / speed : sparkBaseSeconds;
          track.style.setProperty('--' + NS + '-spark-duration', seconds.toFixed(3) + 's');
        }
      };
    }
    const particleSeeds = [[17,15],[20,12],[28,18],[48,21],[69,23],[95,15],[112,20],
      [134,15],[138,24],[150,9],[165,20],[177,10],[190,22],[198,26],[217,15],
      [237,18],[254,12],[275,24],[290,14],[315,20]];
    function icon(name, small = false) {
      const paths = {
        chevron: 'm9 18 6-6-6-6', down: 'm6 9 6 6 6-6',
        reset: 'M3 11a9 9 0 1 1 2.6 7M3 4v7h7',
        check: 'm20 6-11 11-5-5', back: 'm15 18-6-6 6-6',
        model: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5'
      };
      return h('svg', { className: `dsh-codex-reasoning-effort-slider-icon${small ? ' dsh-codex-reasoning-effort-slider-small' : ''}`, viewBox: '0 0 24 24', 'aria-hidden': true },
        h('path', { d: paths[name] || paths.model }));
    }
    function Selector({ directory, load, select, available, locked, sessionId, t, useProjection, useSession, useSessions }) {
      // Exactly the host's root-session availability and persisted Team projection.
      const teamMode = useProjection?.('agentTeam');
      const modelSelection = useProjection?.('modelSelection');
      const addressedChild = useSession?.(s=>s.subagent !== null);
      const listedChild = useSessions?.(s=>s.byId[sessionId]?.origin === 'subagent');
      const teamAvailable = !addressedChild && !listedChild && teamMode !== undefined && teamMode !== null;
      const teamEnabled = teamAvailable && teamMode.enabled === true;
      const [teamBusy, setTeamBusy] = useState(false);
      const [teamConfirm, setTeamConfirm] = useState(false);
      const [teamNotice, setTeamNotice] = useState('');
      const [teamFailure, setTeamFailure] = useState('');
      const teamPending = useRef(false);
      const teamGeneration = useRef(0);

      const state = useSyncExternalStore(fn => directory.subscribe(fn), () => directory.getSnapshot());
      const [open, setOpen] = useState(false);
      const [present, setPresent] = useState(false);
      const [pane, setPane] = useState('effort');
      const [fast, setFast] = useState(false);
      const [preview, setPreview] = useState(null);
      const [dragging, setDragging] = useState(false);
      const [travel, setDragPos] = useState(null);
      const dragPos = travel === null ? null : Math.min(1, travel);
      const tail = travel === null ? 0 : Math.max(0, travel - 1);
      const [message, setMessage] = useState(false);
      const [error, setError] = useState('');
      const [busy, setBusy] = useState(false);
      // Ultra 是 UI 合成档：wire 值仍是 max，armed 决定 Host 是否注入预算提示词。
      const [hostState, setHostState] = useState(undefined);
      const rootRef = useRef(null), popupRef = useRef(null), railRef = useRef(null);
      const burstRef = useRef(null), triggerRef = useRef(null), trackRef = useRef(null);
      const previewRef = useRef(null), dragRef = useRef(false), mountedRef = useRef(true);
      const dragCleanupRef = useRef(null), dragHandlersRef = useRef(null);
      const busyRef = useRef(false);
      const pendingRef = useRef(null);
      const deferTimerRef = useRef(null);
      const timersRef = useRef([]);
      const latest = useRef({});
      const hostRef = useRef(undefined);
      const generation = useRef(0);
      const selection = state.pending || state.current;
      const group = state.groups.find(g => g.id === selection?.provider);
      const model = group?.models.find(m => m.id === selection?.model);
      const nativeEfforts = (model?.reasoning?.efforts || []).filter(e => typeof e.id === 'string' && e.id.length > 0);
      const efforts = [...nativeEfforts];
      const ultraCapable = hostState?.pluginEnabled === true && efforts.some(e => e.id === 'max') && !efforts.some(e => e.id === ULTRA);
      if (ultraCapable) efforts.push({id:ULTRA,name:efforts.some(e=>e.id==='ultra') ? 'Max + Ultra prompt' : 'Ultra'});
      const savedEffort = selection?.reasoningEffort || model?.reasoning?.defaultEffort;
      const savedRoute = selection ? {...selection,reasoningEffort:savedEffort} : undefined;
      const armedUltra = ultraCapable && hostState?.enabled === true && sameRoute(hostState.selection,savedRoute);
      const displayed = preview || (armedUltra ? ULTRA : savedEffort);
      const index = Math.max(0, efforts.findIndex(e => e.id === displayed));
      const fraction = efforts.length > 1 ? index / (efforts.length - 1) : 0;
      const ultra = displayed === ULTRA;
      const visualEffort = ultra ? 'ultra' : displayed;
      const modelName = model?.name || selection?.model || t('choose');
      // 回合进行中宿主会把 reasoningEffort 钉在本次 prompt 上；这时提交新档位会让已保存的
      // thinking 块与随后请求的档位不匹配，API 会拒掉整段历史（content[].thinking 必须原样回传）。
      // 注意：ModelDirectory 的快照里没有运行状态字段，必须向 sessions 服务实时查询。
      const running = Boolean(locked || state.pending);
      const disabled = Boolean(locked || !available || running);
      const teamLocked = Boolean(locked || state.pending || !available || modelSelection === undefined || teamBusy || !teamRef.current);
      useEffect(() => () => { teamGeneration.current++; }, [sessionId]);
      async function changeTeam(next, confirmed = false) {
        if (!teamAvailable || teamLocked || teamPending.current || next === teamEnabled) return;
        if (!confirmed && teamConfirmationRequired(next, modelSelection)) {
          setTeamFailure(''); close(); setTeamConfirm(true); return;
        }
        teamPending.current = true; setTeamBusy(true); setTeamFailure(''); setTeamNotice('');
        const ticket = ++teamGeneration.current;
        try {
          const outcome = await teamRef.current.set(sessionId, next);
          if (ticket !== teamGeneration.current) return;
          setTeamConfirm(false);
          if (outcome.defaultUnconfirmed) setTeamNotice(t('teamDefaultFailed'));
        } catch (cause) {
          if (ticket !== teamGeneration.current) return;
          const message = t('teamFailed') + ': ' + String(cause?.message || cause);
          if (confirmed) setTeamFailure(message);
          else setTeamNotice(message);
        } finally {
          if (ticket === teamGeneration.current) {teamPending.current = false; setTeamBusy(false);}
        }
      }

      const motion = useRef({ speed: 0, from: 0, target: 0, changedAt: 0, travel: 0, burst: 0 });
      latest.current = { open: present, fast, ultra, pane, disabled, locked, available, effort: visualEffort, position: fraction, sessionId, savedRoute, nativeSelection:state.current };

      const acceptState = payload => {
        hostRef.current = payload; setHostState(payload); setFast(payload.fast === true);
      };
      const focusPersistentRef = useRef(false);
      const mode = usePersistent(sessionId, available, open, acceptState, generation, busyRef);
      const responseIndicator = useResponseIndicator(rootRef, sessionId, mode, t);
      latest.current.lockEffort = mode.locked;
      // All pointer coordinates are based on the two endpoints at pointerdown.
      // Never remeasure the changing rail or the moving thumb while captured.
      const gestureRef = useRef(null);
      const suppressClick = useRef(false);
      const buttonPress = useRef(null);
      dragHandlersRef.current = {move:pointerMove,finish,discard:discardDrag};
      const exitChoice = useRef(null);
      const snapTimer = useRef(null);
      const [holding, setHolding] = useState(false);
      const [pullState, setPull] = useState(null);
      const pull = pullState?.distance ?? null;
      const popupLeft = useRef(null);
      const settleOffset = useRef(0);
      const settling = useRef([]);
      const [snapping, setSnapping] = useState(false);
      const [handoff, setHandoff] = useState(null);
      const splitPreview = pullState?.split === true;
      const modelKey = JSON.stringify([selection?.provider, selection?.model, savedEffort]);
      const canMerge = !!(sessionId && available && !disabled && !busy && !pendingRef.current &&
        model && selection && mode.record && !mode.failed && !mode.pending && !mode.enabled);
      const last = efforts.length - 1;
      const incoming = (tail > 0 && canMerge) || handoff === 'in';
      const outgoing = pull !== null && pull > 0 && pull < 40;
      const joining = incoming ? 'in' : outgoing ? 'out' : undefined;
      const join = incoming ? (handoff === 'in' ? 1 : tail) : outgoing ? Math.max(0, 1 - pull / 40) : 0;
      const mergedPreview = splitPreview || handoff === 'out';
      const activeRail = mode.enabled && !mergedPreview;
      const previewUltra = ultra && (mergedPreview || dragging && !mode.enabled);
      const bridgeOffset = incoming ? 20 * join : outgoing ? 40 * join : 0;
      const validChoice = pick => pick.session === sessionId && pick.owner === mode.owner && pick.key === modelKey;
      latest.current.canMerge = canMerge;
      latest.current.modeOwner = mode.owner;
      latest.current.modelKey = modelKey;
      latest.current.paneOpen = open;
      function boundaries() {
        const rail = railRef.current?.getBoundingClientRect();
        if (!rail) return null;
        const b = popupRef.current?.querySelector('.' + NS + '-persistent')?.getBoundingClientRect();
        const scale = b?.width ? b.width / 28 : 1;
        const left = rail.left + 13 * scale;
        const center = b ? b.left + b.width / 2 : rail.left + rail.width + (mode.enabled ? -14 : 27) * scale;
        const end = mode.enabled ? center - 40 * scale : rail.left + rail.width - 13 * scale;
        return { left, end, center, scale, span: Math.max(1, end - left), gap: Math.max(1, center - end) };
      }
      function ratioAt(event) {
        const box = gestureRef.current?.box || boundaries();
        if (!box) return 0;
        const x = event.clientX;
        if (x <= box.end || !canMerge) return Math.max(0, Math.min(1, (x - box.left) / box.span));
        return 1 + Math.min(1, (x - box.end) / box.gap);
      }
      function nearest(event) {
        return Math.round(Math.min(1, ratioAt(event)) * last);
      }
      function capture(event, fromButton) {
        if (gestureRef.current || event.isPrimary === false || (event.button != null && event.button !== 0)) return;
        const box = boundaries();
        if (!box) return;
        for (const animation of settling.current) animation.cancel();
        settling.current = [];
        const node = event.currentTarget;
        node.focus?.({ preventScroll: true });
        // PR #2: a WebView can drop capture mid-drag. Track the physical gesture on window too.
        if (!fromButton) event.preventDefault?.();
        try { node.setPointerCapture(event.pointerId); } catch {}
        const events = [['pointermove','move'],['pointerup','finish'],['pointercancel','discard']].map(([name,method]) =>
          [name, e => { if (event.pointerId === e.pointerId) dragHandlersRef.current[method](e); }]);
        for (const [name,fn] of events) window.addEventListener?.(name,fn,true);
        dragCleanupRef.current = () => {
          for (const [name,fn] of events) window.removeEventListener?.(name,fn,true);
          dragCleanupRef.current = null;
        };
        suppressClick.current = false;
        const g = {
          id:event.pointerId, node, fromButton, box, x:event.clientX, y:event.clientY,
          owner:mode.owner, key:modelKey, session:sessionId, dragged:false, timer:null
        };
        gestureRef.current = g;
        dragRef.current = true;
        return g;
      }
      function cancelHold(g) {
        if (g.timer != null) clearTimeout(g.timer);
        g.timer = null;
        setHolding(false);
      }
      function releaseGesture(g, clear = true) {
        if (gestureRef.current !== g) return;
        dragCleanupRef.current?.();
        gestureRef.current = null;
        cancelHold(g);
        dragRef.current = false;
        setDragging(false);
        setDragPos(null);
        setPull(null);
        if (clear) {
          setPreview(null);
          previewRef.current = null;
          timersRef.current.forEach(clearTimeout);
          motion.current.burst = 0;
          setMessage(false);
        }
      }
      function lostCapture(event) {
        // Preserve PR #2's window fallback, but a lost capture cannot keep the dwell timer armed.
        const g = gestureRef.current;
        if (g && event.pointerId === g.id) cancelHold(g);
      }
      function discardDrag(event) {
        const g = gestureRef.current;
        if (!g || (event?.pointerId != null && event.pointerId !== g.id)) return;
        if (g.fromButton) suppressClick.current = true;
        releaseGesture(g);
      }
      function changeMode(g, enable, effort) {
        suppressClick.current = true;
        releaseGesture(g, enable);
        setHandoff(enable ? 'in' : 'out');
        if (!enable) exitChoice.current = {owner:g.owner, key:g.key, session:g.session, effort};
        void mode.request(enable).then(ok => {
          if (!mountedRef.current || latest.current.sessionId !== g.session ||
              latest.current.modeOwner !== g.owner || latest.current.modelKey !== g.key) return;
          if (!ok) {
            exitChoice.current = null;
            setPreview(null);
            previewRef.current = null;
          } else if (enable) {
            setSnapping(true);
            clearTimeout(snapTimer.current);
            snapTimer.current = setTimeout(() => setSnapping(false), 310);
          }
          setHandoff(null);
        });
      }
      function updateHold(event, g) {
        const vertical = Math.abs((event.clientY ?? 0) - (g.y ?? 0)) / g.box.scale;
        const edge = (event.clientX - g.box.center) / g.box.scale;
        if (!canMerge || vertical > 28 || edge < (g.timer == null ? -3 : -9) || edge > 86) {
          cancelHold(g);
          return;
        }
        if (g.timer != null) return;
        setHolding(true);
        g.timer = setTimeout(() => {
          const view = latest.current;
          if (gestureRef.current !== g) return;
          if (!view.canMerge || view.modeOwner !== g.owner || view.modelKey !== g.key ||
              view.sessionId !== g.session || !view.paneOpen || view.pane !== 'effort' ||
              busyRef.current || pendingRef.current || document.hidden || !mountedRef.current ||
              g.node.hasPointerCapture?.(g.id) === false) return discardDrag();
          changeMode(g, true);
        }, 1000);
      }
      function scrub(event, g) {
        setDragPos(ratioAt(event));
        const effort = efforts[nearest(event)]?.id;
        if (effort && previewRef.current !== effort) showEffort(effort);
        updateHold(event, g);
      }
      function pointerDown(event) {
        if (latest.current.lockEffort || busyRef.current || (disabled && !running) || efforts.length < 2) return;
        const g = capture(event, false);
        if (!g) return;
        setDragging(true);
        scrub(event, g);
      }
      function buttonDown(event) {
        if (event.isPrimary === false || (event.button != null && event.button !== 0) || gestureRef.current) return;
        suppressClick.current = false;
        buttonPress.current = {session:sessionId, owner:mode.owner, key:modelKey, enabled:mode.enabled};
        if (mode.enabled && !mode.pending && !mode.failed && !handoff && efforts.length && model) {
          capture(event, true);
        }
      }
      function pointerMove(event) {
        const g = gestureRef.current;
        if (!g) return;
        if (event.pointerId !== g.id) return;
        if (!validChoice(g) || (event.buttons === 0 && event.pointerType === 'mouse')) return discardDrag();
        if (!g.fromButton) { scrub(event, g); return; }
        const dx = (g.x - event.clientX) / g.box.scale;
        const dy = Math.abs((event.clientY ?? 0) - (g.y ?? 0)) / g.box.scale;
        if (!g.dragged && Math.abs(dx) < 4 && dy < 5) return;
        suppressClick.current = true;
        g.dragged = true;
        if (dy > 36) return discardDrag();
        const distance = Math.max(0, dx);
        // A small hysteresis prevents flicker when the two circles separate.
        g.split = distance >= (g.split ? 18 : 24);
        setPull({distance, split:g.split});
        setDragging(true);
        if (g.split) {
          const pos = Math.max(0, Math.min(1, (g.box.center - distance * g.box.scale - g.box.left) / g.box.span));
          setDragPos(pos);
          const id = efforts[Math.round(pos * last)].id;
          if (previewRef.current !== id) showEffort(id);
        } else {
          setDragPos(null);
          setPreview(null);
          previewRef.current = null;
          setMessage(false);
        }
      }
      function finish(event) {
        const g = gestureRef.current;
        if (!g || event.pointerId !== g.id) return;
        if (!validChoice(g)) return discardDrag();
        if (g.fromButton) {
          if (g.dragged && g.split && mode.enabled && previewRef.current) {
            settleOffset.current = Math.max(0, 40 - (g.x - event.clientX) / g.box.scale);
            changeMode(g, false, previewRef.current);
          } else releaseGesture(g);
          return;
        }
        const next = Number.isFinite(event.clientX) ? efforts[nearest(event)]?.id : previewRef.current;
        if (next === efforts[last]?.id && joining === 'in') settleOffset.current = bridgeOffset;
        releaseGesture(g, false);
        chooseEffort(next);
      }
      function buttonClick(event) {
        const origin = buttonPress.current;
        buttonPress.current = null;
        const consumed = suppressClick.current;
        suppressClick.current = false;
        // A synthesized pointer click can outlive the session in which the
        // initial press occurred. Keyboard activation has no pointer origin.
        if (event?.detail > 0 && (consumed || !origin || !validChoice(origin) || origin.enabled !== mode.enabled)) return;
        if (!gestureRef.current && !handoff) mode.toggle();
      }
      // For a release in the neck, finish the last few pixels from the
      // actual rendered centre. The mask and knob share one easing curve.
      useLayoutEffect(() => {
        if (dragging || !settleOffset.current) return;
        const dx = settleOffset.current;
        settleOffset.current = 0;
        const rail = railRef.current;
        if (!rail || activeRail || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const options = { duration: 145, easing: 'cubic-bezier(.2,.78,.23,1)' };
        const knob = rail.querySelector('.' + NS + '-knob');
        if (!knob?.animate) return;
        settling.current = [knob.animate([
          {transform:'translateX(' + dx + 'px) scale(1.14)'}, {transform:'none'}
        ],options)];
        for (const layer of rail.querySelectorAll('.' + NS + '-fill,.' + NS + '-sparks')) {
          settling.current.push(layer.animate([{width:'calc(100% + ' + (dx - 3) + 'px)'},{width:'100%'}],options));
        }
      }, [dragging, activeRail]);
      // Delay the native selection until a matching host acknowledgement
      // unlocks the same session. A failed or stale response cannot commit.
      useEffect(() => {
        const pick = exitChoice.current;
        if (!pick || handoff || mode.pending) return;
        exitChoice.current = null;
        if (!validChoice(pick) || mode.enabled || mode.failed) return;
        chooseEffort(pick.effort);
      }, [handoff, mode.enabled, mode.pending, mode.failed, sessionId, modelKey, mode.owner]);
      useEffect(() => {
        const cancel = () => {
          buttonPress.current = null;
          discardDrag();
        };
        const hidden = () => { if (document.hidden) cancel(); };
        window.addEventListener?.('blur', cancel);
        document.addEventListener('visibilitychange', hidden);
        return () => {
          window.removeEventListener?.('blur', cancel);
          document.removeEventListener('visibilitychange', hidden);
          if (gestureRef.current || exitChoice.current) {
            previewRef.current = null;
            setPreview(null);
          }
          buttonPress.current = null;
          clearTimeout(gestureRef.current?.timer);
          clearTimeout(snapTimer.current);
          settleOffset.current = 0;
          for (const animation of settling.current) animation.cancel();
          settling.current = [];
          dragCleanupRef.current?.();
          gestureRef.current = null;
          dragRef.current = false;
          exitChoice.current = null;
        };
      }, [sessionId, modelKey, mode.owner]);
      useEffect(() => {
        setDragging(false);
        setPull(null);
        setDragPos(null);
        setHandoff(null);
        setSnapping(false);
        setHolding(false);
      }, [sessionId, modelKey, mode.owner]);
      useEffect(() => {
        const g = gestureRef.current;
        if (g && (mode.failed || !!g.fromButton !== !!mode.enabled || !available)) discardDrag();
      }, [mode.enabled, mode.failed, available]);
      useEffect(() => {
        if (!mode.locked) return;
        discardDrag();
        stopDeferTimer();
        pendingRef.current = null;
        setPreview(null);
        previewRef.current = null;
        timersRef.current.forEach(clearTimeout);
        setMessage(false);
        setPane('effort');
      }, [mode.locked]);
      // A change made through /model must disarm the old route. Do not act while the directory is loading/pending.
      useEffect(() => {
        if (mode.locked || !hostState?.enabled || !savedRoute || state.pending || sameRoute(hostState.selection,savedRoute) || busyRef.current || pendingRef.current) return;
        enqueue({patch:{enabled:false}});
      }, [savedRoute?.provider, savedRoute?.model, savedRoute?.reasoningEffort, hostState?.enabled, state.pending, mode.locked]);

      // 运行中被挂起的操作：等回合结束再补提交，而不是直接丢掉用户的意图。
      useEffect(() => {
        if (disabled || !pendingRef.current) return;
        scheduleDeferredCommit();
      }, [disabled]);

      useEffect(() => {
        if (available) load();
      }, [available, load]);
      useEffect(() => () => {
        stopDeferTimer();
        pendingRef.current = null;
        generation.current += 1;
      }, [sessionId]);
      useLayoutEffect(() => {
        if (open) {
          setPresent(true);
          return;
        }
        const timer = setTimeout(() => setPresent(false), 180);
        return () => clearTimeout(timer);
      }, [open]);
      useEffect(() => {
        mountedRef.current = true;
        return () => {
          mountedRef.current = false;
          dragCleanupRef.current?.();
          timersRef.current.forEach(clearTimeout);
          stopDeferTimer();
          pendingRef.current = null;
        };
      }, []);
      function enterUltra() {
        timersRef.current.forEach(clearTimeout);
        setMessage(true);
        timersRef.current = [
          setTimeout(() => { motion.current.burst = performance.now(); }, 220),
          setTimeout(() => { if (mountedRef.current) setMessage(false); }, 1800)
        ];
      }
      function showEffort(id) {
        const before = previewRef.current || (armedUltra ? ULTRA : savedEffort);
        previewRef.current = id;
        setPreview(id);
        if (id === ULTRA && before !== ULTRA && !dragRef.current) enterUltra();
        else if (id !== ULTRA) {
          timersRef.current.forEach(clearTimeout);
          motion.current.burst = 0;
          setMessage(false);
        }
      }
      // 向 sessions 服务实时询问该会话是否有进行中的回合。
      // ctx 只存在于 apply(ctx) 作用域，组件内拿不到，因此由模块级 sessionsRef 注入。
      async function sessionBusy() {
        const probe = sessionsRef.current;
        const key = sessionId;
        if (!probe || key === undefined || latest.current.locked) return true;
        try {
          // DSH 0.2.x 的 ISessions 没有 turnOf/state/isRunning；真实运行状态在
          // binding(id).session（SessionFace = ISession & ObservableSnapshot<SessionSnapshot>）里。
          if (typeof probe.binding === 'function') {
            const bound = probe.binding(key);
            const face = bound && bound.session;
            const snapshot = face && typeof face.getSnapshot === 'function' ? face.getSnapshot() : undefined;
            if (snapshot !== undefined && typeof snapshot.running === 'boolean') return snapshot.running;
          }
          if (typeof probe.turnOf === 'function') return Boolean(probe.turnOf(key));
          if (typeof probe.state === 'function') return Boolean(probe.state(key)?.turn);
          if (typeof probe.get === 'function') return Boolean(probe.get(key)?.turn);
          if (typeof probe.isRunning === 'function') return Boolean(probe.isRunning(key));
          if (typeof probe.running === 'function') return Boolean(probe.running(key));
        } catch { return true; }
        return true;
      }
      function stopDeferTimer() {
        if (deferTimerRef.current !== null) { clearInterval(deferTimerRef.current); deferTimerRef.current = null; }
      }
      // Keep one complete intent per session: native selection first, then prompt flags.
      function scheduleDeferredCommit() {
        if(deferTimerRef.current !== null) return;
        deferTimerRef.current = setInterval(async()=>{
          if(!pendingRef.current){stopDeferTimer();return}
          if(busyRef.current || await sessionBusy()) return;
          const next=pendingRef.current; pendingRef.current=null; stopDeferTimer(); void commit(next);
        },1200);
      }
      function enqueue(job){
        if (!latest.current.available || !sessionId) return;
        const previous=pendingRef.current;
        const combined={...previous,...job,...(job.selection?{origin:latest.current.nativeSelection}:{}),patch:{...previous?.patch,...job.patch}};
        if(busyRef.current){pendingRef.current=combined;scheduleDeferredCommit();return}
        pendingRef.current=null; stopDeferTimer(); void commit(combined);
      }
      async function commit(job){
        if(!job || busyRef.current) return;
        busyRef.current=true;setBusy(true);setError('');
        const token=++generation.current;
        const alive=()=>mountedRef.current && generation.current===token && latest.current.sessionId===sessionId;
        let queued=false;
        try {
          if(!(latest.current.lockEffort && !job.selection && typeof job.patch.fast === "boolean" && job.patch.enabled === undefined) && await sessionBusy()) {queued=true;pendingRef.current={...job,...pendingRef.current,patch:{...job.patch,...pendingRef.current?.patch}};scheduleDeferredCommit();return}
          if(!alive()) return;
          if(job.selection && job.origin && !sameRoute(job.origin,latest.current.nativeSelection)) {setPreview(null);previewRef.current=null;return}
          if(job.selection && !sameRoute(job.selection,latest.current.nativeSelection)){
            const result=await select(job.selection);
            if(!result?.ok) throw Error(result?.error?.message||t('failed'));
          }
          if(!alive())return;
          if(Object.keys(job.patch||{}).length && hostRef.current?.pluginEnabled===true) {
            const patch={...job.patch};
            if(patch.enabled===true) patch.selection=job.selection || latest.current.savedRoute;
            // Native selection was acknowledged; host independently checks its actual route and idle status.
            const payload=await writeHostState(sessionId,patch);
            if(alive()) acceptState(payload);
          }
        } catch(cause){
          if(alive()){
            setError(String(cause?.message || t('failed')));
            try{const payload=await readHostState(sessionId);if(alive())acceptState(payload)}catch{}
          }
        } finally {
          if(alive()){
            busyRef.current=false;setBusy(false);
            if(pendingRef.current) scheduleDeferredCommit();
            else if(!queued){setPreview(null);previewRef.current=null}
          }
        }
      }
      function chooseEffort(id){ if (latest.current.lockEffort) return;
        if(!selection || busyRef.current || !efforts.some(e=>e.id===id)) return;
        const wire=id===ULTRA?'max':id;
        showEffort(id);
        enqueue({selection:{...selection,reasoningEffort:wire},patch:{enabled:id===ULTRA}});
      }
      function close() {
        popupLeft.current = null;
        discardDrag();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
      useLayoutEffect(() => {
        if (!open) return;
        let layoutFrame = 0;
        if (focusPersistentRef.current || pane === 'models') {
          const panel = popupRef.current;
          const focus = focusPersistentRef.current;
          focusPersistentRef.current = false;
          if (pane === 'models') {
            const menu = panel?.querySelector('[role="menu"]');
            const item = menu?.querySelector('[role="menuitemradio"][aria-checked="true"]:not(:disabled)')
              || menu?.querySelector('[role="menuitemradio"]:not(:disabled)');
            if (menu && !menu.contains(document.activeElement)) {
              (item || menu).focus({ preventScroll: true });
              item?.scrollIntoView({ block: 'nearest' });
            }
          } else {
            const key = focus === 'model-link' ? focus : mode.enabled ? 'persistent' : 'rail';
            const element = panel?.querySelector('.' + NS + '-' + key + ':not(:disabled)')
              || panel?.querySelector('.' + NS + '-persistent');
            element?.focus({ preventScroll: true });
          }
        }
        function outside(event) {
          if (!rootRef.current?.contains(event.target) && !popupRef.current?.contains(event.target)) close();
        }
        function escape(event) {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          if (latest.current.pane === 'models') leaveModels();
          else close();
        }
        function align() {
          if (dragRef.current) return;
          const trigger = triggerRef.current?.getBoundingClientRect();
          const popup = popupRef.current;
          if (!trigger || !popup) return;
          const width = Math.min(256, innerWidth - 24);
          const left = Math.max(12, Math.min((popupLeft.current ??= trigger.right - width), innerWidth - width - 12));
          // 弹层已 portal 到 body，定位变量必须写在弹层自身（跨树无法从 root 继承）
          const anchor = popupRef.current ?? rootRef.current;
          anchor.style.setProperty('--dsh-codex-reasoning-effort-slider-left', `${left}px`);
          anchor.style.setProperty('--dsh-codex-reasoning-effort-slider-bottom', `${pickerBottom(trigger, innerHeight, parseFloat(popup.style.getPropertyValue('--' + NS + '-height')) || 98)}px`);
        }
        function resized() {
          popupLeft.current = null;
          cancelAnimationFrame(layoutFrame);
          const until = performance.now() + 500;
          function settle() {
            align();
            if (performance.now() < until) layoutFrame = requestAnimationFrame(settle);
          }
          layoutFrame = requestAnimationFrame(settle);
        }
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape, true);
        window.addEventListener('resize', resized);
        document.addEventListener('scroll', align, true);
        align();
        return () => {
          document.removeEventListener('pointerdown', outside);
          document.removeEventListener('keydown', escape, true);
          window.removeEventListener('resize', resized);
          document.removeEventListener('scroll', align, true);
          cancelAnimationFrame(layoutFrame);
        };
      }, [open, displayed, mode.enabled, fast, modelName, pane, dragging]);
      useEffect(() => {
        if (activeRail || !present || pane !== 'effort') return;
        let frame = 0, bursting = false;
        const burst = burstRef.current, track = trackRef.current;
        if (!burst || !track) return;
        const bctx = burst.getContext('2d');
        const retime = normalSparkDrift(track);
        function draw(time) {
          const current = latest.current;
          const m = motion.current;
          const effortSpeed = current.effort === 'low' ? 0.18 : current.effort === 'high' ? 0.45 : 0.3;
          // 统一用 px/s：Ultra 单独 68（已定稿），Ultra+Fast 118 并带 1.2s easeOutBack 加速段——
          // 从 Ultra 的速度冲上去、轻微过冲再落定，肉眼能看出“由 Ultra 过渡而来”。
          const isMax = current.effort === 'max';
          const targetPx = current.ultra
            ? (current.fast ? 118 : 68)
            : isMax ? (current.fast ? 95 : 68)
            : current.fast ? 120 * effortSpeed : 0;
          if (m.changedAt === 0) { m.speed = targetPx; m.from = targetPx; m.target = targetPx; m.changedAt = time || 1; }
          if (targetPx !== m.target) { m.from = m.speed; m.target = targetPx; m.changedAt = time; }
          const span = current.ultra ? 1200 : isMax ? 800 : 600;
          const p = Math.min(1, Math.max(0, (time - m.changedAt) / span));
          const accelerating = m.target > m.from;
          const c1 = 1.70158, c3 = c1 + 1;
          const q = p - 1;
          const eased = accelerating ? 1 + c3 * q * q * q + c1 * q * q : p * p * (3 - 2 * p);
          m.speed = m.from + (m.target - m.from) * eased;
          retime(m.speed);
          const activeBurst = current.open && m.burst && time - m.burst < 520;
          if (bursting || activeBurst) bctx.clearRect(0, 0, 144, 144);
          bursting = activeBurst;
          if (activeBurst) {
            const age = (time - m.burst) / 1000;
            for (let i = 0; i < 22; i++) {
              const angle = i * 2.399 + .18;
              const x = 72 + Math.cos(angle) * (43 + (48 + i % 5 * 12) * age * 2);
              const y = 72 + Math.sin(angle) * (43 + (48 + i % 4 * 10) * age * 2);
              bctx.beginPath(); bctx.arc(x, y, (i % 6 === 0 ? 2.3 : 1.35) * 2 * (1 - age), 0, Math.PI * 2);
              bctx.fillStyle = 'rgba(165,107,233,' + (.7 * (1 - age / .52)) + ')'; bctx.fill();
            }
          }
          frame = requestAnimationFrame(draw);
        }
        frame = requestAnimationFrame(draw);
        return () => { cancelAnimationFrame(frame); if (bursting) bctx.clearRect(0, 0, 144, 144); };
      }, [efforts.length, pane, present, activeRail]);
      function keyDown(event) {
        if (latest.current.lockEffort) return;
        let next = index;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next++;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next--;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = efforts.length - 1;
        else return;
        event.preventDefault();
        chooseEffort(efforts[Math.max(0, Math.min(efforts.length - 1, next))]?.id);
      }
      function chooseModel(provider, nextModel) {
        if (latest.current.lockEffort) return;
        if (disabled || busyRef.current) return;
        const same = selection?.provider === provider && selection?.model === nextModel.id;
        const id = same ? savedEffort : nextModel.reasoning?.defaultEffort;
        leaveModels();
        timersRef.current.forEach(clearTimeout);
        motion.current.burst = 0;
        setMessage(false);
        enqueue({selection:{provider,model:nextModel.id,...(id?{reasoningEffort:id}:{})},patch:{enabled:false}});
      }
      function leaveModels() {
        focusPersistentRef.current = 'model-link';
        setPane('effort');
      }
      function modelKeyDown(event) {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          event.stopPropagation();
          leaveModels();
          return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const options = [...popupRef.current.querySelectorAll('.dsh-codex-reasoning-effort-slider-models [role="menuitemradio"]:not(:disabled)')];
        if (!options.length) return;
        event.preventDefault();
        const active = options.indexOf(document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
          : active < 0 ? (event.key === 'ArrowDown' ? 0 : options.length - 1)
          : (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
        options[next].focus({ preventScroll: true });
        options[next].scrollIntoView({ block: 'nearest' });
      }
      const classes = `dsh-codex-reasoning-effort-slider-popup${!open ? ' closed' : ''}${ultra ? ' ultra' : ''}${fast ? ' fast-mode' : ''}${message && !dragging && !handoff ? ' message' : ''}${running ? ' locked' : ''}`;
      const status = error || state.error || '';
      const currentLabel = labelOf(efforts.find(e=>e.id===displayed),displayed,state.retainedEffort);
      const triggerLabel = currentLabel;
      const effortName = displayed === 'xhigh' ? 'Extra High' : currentLabel;
      const caption = activeRail || holding || handoff === 'in' ? t('persistent') : effortName;
      const chipText = mode.enabled ? t('persistent') : effortName;
      const activePhase = mode.record?.phase || 'off';
      const notice = !!mode.warning && mode.enabled && activePhase === 'armed' && !mode.failed && !mode.pending;
      const summary = mode.failed ? persistentSummary(mode, t)
        : holding ? t('holdPersistent')
        : previewUltra || notice && activeRail ? t('persistentWarning')
        : mergedPreview || handoff ? '' : persistentSummary(mode, t);
      const detail = mode.failed ? summary : '';
      const canStart = Boolean(sessionId && available && !disabled && !busy && !dragging &&
        !pendingRef.current && model && selection);
      const colorPosition = dragPos === null ? fraction : dragPos;
      const shade = effortShade(efforts, handoff === 'in' ? 1 : colorPosition, joining ? join : tail);
      const previewInk = dragging && !mode.enabled && !holding ? { color: shade.label } : undefined;
      const attributes = { 'data-scrubbing': dragging, 'data-persistent': mode.enabled ? 'on' : 'off', 'data-phase': activePhase };
      const pendingStop = preview !== null && preview !== savedEffort;
      const modelCount = state.groups.reduce((count, provider) => count + provider.models.length, 0);
      const menuHeight = 34 + Math.max(1, modelCount) * 30 + (state.groups.length > 1 ? state.groups.length * 22 : 0);
      const modelsView = h('div', { className: `dsh-codex-reasoning-effort-slider-pane dsh-codex-reasoning-effort-slider-models${pane !== 'models' ? ' hidden' : ''}`,
        role: 'menu', tabIndex: -1, 'aria-label': t('model'), inert: pane !== 'models' ? '' : undefined, onKeyDown: modelKeyDown },
        h('button', { type: 'button', className: NS + '-menu-title', role: 'menuitem', tabIndex: -1,
          'aria-label': t('choose') + ' · ' + t('back'), onClick: leaveModels }, t('choose')),
        ...state.groups.map(provider => h('div', { key: provider.id },
          state.groups.length > 1 ? h('div', { className: 'dsh-codex-reasoning-effort-slider-group' }, provider.name) : null,
          ...provider.models.map(option => h('button', {
            key: option.id, className: 'dsh-codex-reasoning-effort-slider-option', role: 'menuitemradio',
            'aria-checked': selection?.provider === provider.id && selection?.model === option.id,
            disabled: mode.locked || busy, onClick: () => chooseModel(provider.id, option)
          }, h('span', { className: 'dsh-codex-reasoning-effort-slider-option-name', title: option.name }, option.name),
          selection?.provider === provider.id && selection?.model === option.id ? icon('check', true) : null)))),
        !state.groups.length ? h('div', { className: 'dsh-codex-reasoning-effort-slider-status' }, state.status === 'loading' ? t('loading') : t('empty')) : null);
      // 弹层必须 portal 到 body：聊天面板带 backdrop-filter 时会给 position:fixed 的后代
      // 重新创建包含块，弹层会按面板坐标漂移。
      const popupNode = h('section', { className: classes, ...attributes, 'data-persistent': activeRail ? 'on' : 'off',
        'data-joining': joining, 'data-holding': holding, 'data-snapping': snapping,
        'data-split': mergedPreview, 'data-warning': notice && activeRail, ref: popupRef, role: 'dialog', 'data-effort': visualEffort || '', 'aria-label': pane === 'models' ? t('model') : t('effort'),
        'aria-hidden': !open, inert: !open ? '' : undefined, style: { '--dsh-codex-reasoning-effort-slider-height': `${pane === 'models' ? menuHeight : teamAvailable ? 144 : 98}px` } },
          modelsView,
          h('div', { className: `dsh-codex-reasoning-effort-slider-pane dsh-codex-reasoning-effort-slider-main${teamAvailable ? ' with-team' : ''}${pane !== 'effort' ? ' hidden' : ''}`, inert: pane !== 'effort' ? '' : undefined },
            h('button',{className:`dsh-codex-reasoning-effort-slider-tool dsh-codex-reasoning-effort-slider-fast${fast?' active':''}`,'aria-label':t('fast'),'aria-pressed':fast,disabled:!!mode.pending||busy||!hostState?.pluginEnabled,onClick:()=>enqueue({patch:{fast:!fast}})},
              h('svg', { className: 'dsh-codex-reasoning-effort-slider-bolt', viewBox: '0 0 24 24', 'aria-hidden': true },
                h('path', { d: 'M14.4 2Q16 .2 15.8 2.5L15.1 8.5H20.5Q22 8.5 21 9.8L10.7 21.7Q9 23.4 9.2 21.2L10 14.2H4.2Q2.6 14.2 3.6 12.9L14.4 2Z' })),
              h('span', { className: 'dsh-codex-reasoning-effort-slider-tooltip', role: 'tooltip' },
                t('fast'))),
            h('button', { className: 'dsh-codex-reasoning-effort-slider-model-link', disabled: mode.locked, onClick: () => setPane('models'), 'aria-label': mode.enabled ? caption : t('model'),
              title: detail || undefined },
              h('span', { className: NS + '-heading', style: previewInk }, caption || t('choose')),
              summary
                ? h('span', { className: NS + '-persistent-status', role: mode.failed ? 'alert' : 'status' }, summary)
                : h('span', { className: NS + '-model' }, h('span', { className: NS + '-model-name' }, modelName), icon('chevron', true))),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-warning' }, h('span', null, t('warning'))),
            h('button',{className:'dsh-codex-reasoning-effort-slider-tool dsh-codex-reasoning-effort-slider-reset',disabled:mode.locked||busy||!selection,'aria-label':t('reset'),onClick:()=>{
              const id=model?.reasoning?.defaultEffort;
              if(id) showEffort(id);
              enqueue({...(id?{selection:{...selection,reasoningEffort:id}}:{}),patch:{fast:false,enabled:false}});
            }},icon('reset'),h('span',{className:'dsh-codex-reasoning-effort-slider-tooltip',role:'tooltip'},t('reset'))),
            efforts.length || mode.enabled ? h('div', { className: `dsh-codex-reasoning-effort-slider-rail${dragging ? ' dragging' : ''}`, ref: railRef,
              'data-effort': visualEffort || '', 'data-locked': locked ? '' : undefined,
              'data-color-t': colorPosition, 'data-color-tail': tail,
              style: {
                '--dsh-codex-reasoning-effort-slider-pos': colorPosition,
                '--dsh-codex-reasoning-effort-slider-advance': bridgeOffset + 'px',
                '--dsh-codex-reasoning-effort-slider-pull': (40 - bridgeOffset) + 'px',
                '--dsh-codex-reasoning-effort-slider-reveal': shade.opacity
              }, role: 'slider', tabIndex: mode.locked ? -1 : 0,
              'aria-label': mode.enabled ? t('persistent') : t('effort'), 'aria-valuemin': 0, 'aria-valuemax': Math.max(0, efforts.length - 1),
              'aria-valuenow': index, 'aria-valuetext': mode.enabled ? caption : currentLabel, 'aria-disabled': mode.locked || busy || disabled,
              onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: finish,
              onPointerCancel: discardDrag, onLostPointerCapture: lostCapture,
              onKeyDown: keyDown
            }, activeRail ? persistentParticles(fast) : null, h('div', { className: 'dsh-codex-reasoning-effort-slider-fill', style: { backgroundImage: shade.backgroundImage } }),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-sparks', 'aria-hidden': true },
              h('div', { className: 'dsh-codex-reasoning-effort-slider-sparks-track', ref: trackRef,
                style: { width: sparkTileWidth * 2, height: sparkTileHeight } },
                [0, 1].map(key => h('canvas', { key, className: NS + '-particles',
                  width: sparkTileWidth * 2, height: sparkTileHeight * 2,
                  style: { width: sparkTileWidth, height: sparkTileHeight } })))),
            h('div', { className: 'dsh-codex-reasoning-effort-slider-knob' }), h('canvas', { ref: burstRef, className: 'dsh-codex-reasoning-effort-slider-burst', width: 144, height: 144 }))
              : h('div', { className: NS + '-noeffort' }, t('unsupported')),
            persistentButton(mode, canStart, t, holding, { down:buttonDown, move:pointerMove, up:finish,
              cancel:discardDrag, click:buttonClick, dragging }),
            joining ? mergeBridge(join, joining) : null,
            teamAvailable ? h('div', {className:'dsh-codex-reasoning-effort-slider-team-row',title:t('teamHelp')},
              h('span',{className:'dsh-codex-reasoning-effort-slider-team-label'},h(IconAgentsOutlineRegular,{size:14}), t('team')),
              h(Switch,{className:'dsh-codex-reasoning-effort-slider-team-switch',label:t('team'),checked:teamEnabled,disabled:teamLocked || busy,onChange:next=>changeTeam(next)})) : null),

          busy ? h('div', { className: 'dsh-codex-reasoning-effort-slider-sr', role: 'status' }, t('busy')) : null,
          status ? h('div', { className: 'dsh-codex-reasoning-effort-slider-status dsh-codex-reasoning-effort-slider-error', role: 'alert' },
            h('span', { className: 'dsh-codex-reasoning-effort-slider-error-text', title: status }, status),
            h('button', { className: 'dsh-codex-reasoning-effort-slider-menu-back', 'aria-label': t('retry'), title: t('retry'),
              onClick: () => { setError(''); load(); } }, icon('reset', true))) : null);
      return h('div', { className: 'dsh-codex-reasoning-effort-slider-root', ref: rootRef, 'data-dsh-codex-reasoning-effort-slider-session': true },
        h('style', null, styles), responseIndicator,
        h('button', { className: `dsh-codex-reasoning-effort-slider-trigger${ultra ? ' ultra' : ''}`, 'data-effort': visualEffort || '', ref: triggerRef, ...attributes, disabled: disabled && !mode.enabled,
          title: detail || undefined,
          'aria-label': `${modelName} ${chipText || triggerLabel}${fast ? ' · ' + t('fast') : ''}${teamEnabled ? ' · ' + t('team') : ''}${pendingStop ? ' · pending' : ''}`, 'aria-expanded': open, 'aria-haspopup': 'dialog', 'aria-busy': busy || pendingStop,
          onClick: event => {
            focusPersistentRef.current = event?.detail === 0;
            if (open) close();
            else { setPane(model || mode.enabled ? 'effort' : 'models'); setOpen(true); load(); }
          }
        }, fast ? h('svg', { className: 'dsh-codex-reasoning-effort-slider-trigger-bolt', viewBox: '0 0 24 24', 'aria-hidden': true },
          h('path', { d: 'M14.4 2Q16 .2 15.8 2.5L15.1 8.5H20.5Q22 8.5 21 9.8L10.7 21.7Q9 23.4 9.2 21.2L10 14.2H4.2Q2.6 14.2 3.6 12.9L14.4 2Z' })) : null,
        h('span', { className: 'dsh-codex-reasoning-effort-slider-compact' }, icon('model')),
        h('span', { className: 'dsh-codex-reasoning-effort-slider-caption' }, modelName,
          teamEnabled ? h('span',{className:'dsh-codex-reasoning-effort-slider-team-icon','aria-hidden':true},h(IconAgentsOutlineRegular,{size:14})) : null,
          chipText ? h('span', { className: 'dsh-codex-reasoning-effort-slider-trigger-effort', style: previewInk }, ` ${chipText}`) : null), icon('down', true)),
        typeof document !== 'undefined' ? ReactDOM.createPortal(popupNode, document.body) : popupNode,
        teamConfirm ? h(Modal,{open:true,tone:'warning',title:t('teamConfirm'),closeLabel:t('cancel'),
          onClose:()=>{if(!teamBusy){setTeamConfirm(false);setTeamFailure('')}},
          footer:h(React.Fragment,null,
            h(Button,{variant:'outline',disabled:teamBusy,'data-modal-autofocus':true,onClick:()=>{setTeamConfirm(false);setTeamFailure('')}},t('cancel')),
            h(Button,{variant:'primary',disabled:teamBusy||teamLocked,onClick:()=>changeTeam(false,true)},t('confirm')))},
          h('p',{className:'dsh-codex-reasoning-effort-slider-team-warning'},t('teamWarning')),
          teamFailure ? h('p',{role:'alert'},teamFailure) : null) : null,
        teamNotice ? h(Toast,{text:teamNotice,icon:h(IconWarningOutlineRegular),onDone:()=>setTeamNotice('')}) : null);
    }
    return {
      inject: ['slots', 'modelDirectories', 'sessions', 'locale', 'remote', 'remote.session'],
      apply(ctx) {
        ctx.effect(() => { sessionsRef.current=ctx.sessions;return()=>{sessionsRef.current=undefined;}; });
        ctx.inject(['remote.effortSlider'],scope=>{
          const remote=scope.remote.effortSlider;remoteRef.current=remote;
          scope.effect(()=>()=>{if(remoteRef.current===remote)remoteRef.current=undefined});
        });
        ctx.effect(()=>{
          remoteRef.ready=ctx.remote.$mount(effortRemoteContribution(require('zod').z)).catch(()=>undefined);
          return async()=>{const dispose=await remoteRef.ready;remoteRef.ready=undefined;if(typeof dispose==='function')await dispose()};
        });
        ctx.effect(() => ctx.locale.register(NS, { zh, en }));
        ctx.inject(['remote.agentTeams'], scope => {
          const service = scope.remote.agentTeams;
          const controller = {set:(sessionId,enabled)=>setOfficialTeamMode(service,scope.get?.('configForms'),sessionId,enabled)};
          teamRef.current = controller;
          scope.effect(()=>()=>{if(teamRef.current===controller)teamRef.current=undefined});
        });
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock', id: 'dsh-effort-slider-response', order: 100,
          inject: sessionId => ({ responseSessionId: sessionId })
        }, ResponseDock));
        ctx.slots.inject('conversation.input.model', () => ctx.slots.register({
          name: 'conversation.input.model',
          // single slot 的官方替换方式：不同 priority 可共存，最低的渲染。
          priority: -1,
          locale: NS,
          inject(sessionId) {
            const directory = ctx.modelDirectories.directoryFor(sessionId);
            const address=ctx.sessions.subagentAddress(sessionId); const available=address===undefined||address.mode==='continuable';
            return {
              available, directory: directory.store, sessionId,
              load: () => { if (available) directory.load().catch(() => {}); },
              select: selection => available ? directory.select(selection) : Promise.resolve(undefined)
            };
          }
        }, props=>h(Selector,{...props,key:props.sessionId})));
      }
    };
  }
});
