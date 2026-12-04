import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { rootFontPx } from '../lib/fit'

type AutoFitTextProps = {
  children: ReactNode
  /** Ideal (maximum) font size in rem, so it follows the screen-sized root. */
  maxRem: number
  /** Readability floor in rem — never shrinks below this. */
  minRem: number
  /**
   * Applied to the fitting box. Must set the box's height budget — `flex-1`,
   * `max-h-[30vh]`, etc. — since the box has no intrinsic height: a `max-h` lets
   * the box shrink to short content yet cap (and scale) tall content.
   */
  className?: string
  /** Applied to the sized content; `w-full` for grids that should span the box. */
  innerClassName?: string
  /** Re-fit when this value changes (e.g. the active question id). */
  resetKey?: unknown
}

/**
 * Scales its children's font-size down — between `minRem` and `maxRem` — so the
 * content fits its box instead of overflowing. Children sized in `em` scale with
 * it. Re-fits on container resize and whenever `resetKey` changes, keeping long
 * content readable on the projector rather than clipping it.
 */
export function AutoFitText({
  children,
  maxRem,
  minRem,
  className,
  innerClassName,
  resetKey
}: AutoFitTextProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const [fontPx, setFontPx] = useState<number | null>(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    const inner = innerRef.current
    if (!box || !inner) return

    const fits = (px: number): boolean => {
      inner.style.fontSize = `${px}px`
      return inner.scrollHeight <= box.clientHeight && inner.scrollWidth <= box.clientWidth
    }

    const fit = () => {
      const root = rootFontPx()
      const maxPx = maxRem * root
      const minPx = minRem * root
      let best = minPx
      if (fits(maxPx)) {
        best = maxPx
      } else {
        let lo = minPx
        let hi = maxPx
        for (let i = 0; i < 8; i++) {
          const mid = (lo + hi) / 2
          if (fits(mid)) {
            best = mid
            lo = mid
          } else {
            hi = mid
          }
        }
      }
      setFontPx(best)
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [maxRem, minRem, resetKey])

  return (
    <div
      ref={boxRef}
      className={`flex w-full items-center justify-center overflow-hidden ${className ?? ''}`}
    >
      <div
        ref={innerRef}
        className={innerClassName}
        style={{ fontSize: fontPx === null ? `${maxRem}rem` : `${fontPx}px` }}
      >
        {children}
      </div>
    </div>
  )
}

export default AutoFitText
