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
