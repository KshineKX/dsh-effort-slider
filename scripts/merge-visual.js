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
