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
