// The commits tip's behaviour, loaded by CommitsTip on the first pointer over the chart (mockup script
// line 540). Shows the hovered week's data-tip above its bar, kept inside the chart's width; above the
// red bar it clears the "<n> in one week" label.

/** Gap between a bar's top and the tip, and the extra lift over the red bar's label. */
const GAP = 8
const OVER_LABEL = 54

/** Starts the tip on `plot`; `first` is the target of the pointer that loaded it. Returns the stop function. */
export function startTip(plot: HTMLElement, tip: HTMLElement, first: EventTarget | null): () => void {
  const show = (target: EventTarget | null) => {
    const bar = target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null
    if (!bar || !plot.contains(bar)) {
      tip.removeAttribute('data-on')
      return
    }
    tip.textContent = bar.dataset.tip ?? ''
    const a = (bar.querySelector('i') ?? bar).getBoundingClientRect()
    const o = plot.getBoundingClientRect()
    const label = [...bar.querySelectorAll('b')].some((b) => b.getClientRects().length > 0)
    const x = a.left - o.left + a.width / 2 - tip.offsetWidth / 2
    const y = a.top - o.top - tip.offsetHeight - (label ? OVER_LABEL : GAP)
    tip.style.transform = `translate(${Math.max(0, Math.min(o.width - tip.offsetWidth, x))}px, ${y}px)`
    tip.setAttribute('data-on', '')
  }
  const over = (e: PointerEvent) => show(e.target)
  const leave = () => tip.removeAttribute('data-on')
  plot.addEventListener('pointerover', over)
  plot.addEventListener('pointerleave', leave)
  show(first)
  return () => {
    plot.removeEventListener('pointerover', over)
    plot.removeEventListener('pointerleave', leave)
  }
}
