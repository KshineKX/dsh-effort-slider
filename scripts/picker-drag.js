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
