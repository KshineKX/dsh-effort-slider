import fs from 'node:fs'

const read = name => fs.readFileSync(new URL(name, import.meta.url), 'utf8').replace(/\r\n/g, '\n').trimEnd()

export function addEffortGradient(patch) {
  const anchor = (name, before, after) => patch('Continuous gradient: ' + name, before, after)
  const endStyles = '    `;\n    const particleSeeds ='
  const ns = 'dsh-codex-reasoning-effort-slider'
  anchor('styles', endStyles, read('effort-gradient.css').replaceAll('pickerNS', ns) + '\n' + endStyles)
  anchor('palette', '    const labels = {', read('effort-gradient.js') + '\n    const labels = {')
  anchor('separate visual extension from native effort', '      const [dragPos, setDragPos] = useState(null);',
    `      const [travel, setDragPos] = useState(null);
      const dragPos = travel === null ? null : Math.min(1, travel);
      const tail = travel === null ? 0 : Math.max(0, travel - 1);`)

  anchor('freeze the popup while the chip changes width', '        function align() {',
    '        function align() {\n          if (dragRef.current) return;')
  anchor('align again after release', '[open, displayed, mode.enabled, fast, modelName, pane]',
    '[open, displayed, mode.enabled, fast, modelName, pane, dragging]')
  anchor('style at pointer rather than nearest stop', '      const attributes = { \'data-persistent\':',
    `      const colorPosition = dragPos === null ? fraction : dragPos;
      const shade = effortShade(efforts, handoff === 'in' ? 1 : colorPosition, joining ? join : tail);
      const previewInk = dragging && !mode.enabled && !holding ? { color: shade.label } : undefined;
      const attributes = { 'data-scrubbing': dragging, 'data-persistent':`)
  anchor('heading', "h('span', { className: NS + '-heading' },", "h('span', { className: NS + '-heading', style: previewInk },")
  anchor('chip', "h('span', { className: 'dsh-codex-reasoning-effort-slider-trigger-effort' },",
    "h('span', { className: 'dsh-codex-reasoning-effort-slider-trigger-effort', style: previewInk },")
  anchor('visible track', "              style: { '--dsh-codex-reasoning-effort-slider-pos': dragPos === null ? fraction : dragPos }, role: 'slider',",
    `              'data-color-t': colorPosition, 'data-color-tail': tail,
              style: {
                '--dsh-codex-reasoning-effort-slider-pos': colorPosition,
                '--dsh-codex-reasoning-effort-slider-advance': bridgeOffset + 'px',
                '--dsh-codex-reasoning-effort-slider-pull': (40 - bridgeOffset) + 'px',
                '--dsh-codex-reasoning-effort-slider-reveal': shade.opacity
              }, role: 'slider',`)
  anchor('live fill', "h('div', { className: 'dsh-codex-reasoning-effort-slider-fill' })",
    "h('div', { className: 'dsh-codex-reasoning-effort-slider-fill', style: { backgroundImage: shade.backgroundImage } })")
}
