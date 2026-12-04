import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { fitScale } from '../lib/fit'

/**
 * Scales a block of mixed sizes down, as a whole, until it fits its box. For
 * content like the ranking, where shrinking one font size would break the
 * proportions between the podium and the rest.
 */
export function ScaleToFit({
  children,
  className,
  innerClassName,
  style,
  minScale = 0.4
}: {
  children: ReactNode
  className?: string
  innerClassName?: string
  style?: CSSProperties
  minScale?: number
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const box = boxRef.current
    const inner = innerRef.current
    if (!box || !inner) return
    // offsetWidth/Height ignore the transform, so this measures natural size.
    const fit = () =>
      setScale(
        fitScale(
          { width: inner.offsetWidth, height: inner.offsetHeight },
          { width: box.clientWidth, height: box.clientHeight },
          minScale
        )
      )
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    observer.observe(inner)
    return () => observer.disconnect()
  }, [minScale])

  return (
    <div ref={boxRef} className={`relative overflow-hidden ${className ?? ''}`} style={style}>
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={innerRef}
          className={innerClassName}
          style={{ transform: `scale(${scale})`, transformOrigin: 'center' }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}

export default ScaleToFit
