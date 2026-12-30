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
