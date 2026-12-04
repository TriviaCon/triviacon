import { useCallback, useEffect, useRef, useState } from 'react'
import { maxTileSize, rootFontPx } from '../lib/fit'

interface GridLayout {
  cols: number
  tileSize: number
  gap: number
}

/**
 * Given a container ref and tile count, computes the optimal number of columns
 * and square tile size to maximize tile area within the available space. Tile
 * cap and gap follow the screen, so a short board fills a large display.
 */
export function useSquareGrid(count: number) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<GridLayout>({ cols: 1, tileSize: 0, gap: 12 })

  const compute = useCallback(() => {
    const el = containerRef.current
    if (!el || count === 0) return

    const W = el.clientWidth
    const H = el.clientHeight
    if (W === 0 || H === 0) return
    const gap = Math.round(rootFontPx() * 0.75)
    const cap = maxTileSize(H)

    let bestSize = 0
    let bestCols = 1

    for (let c = 1; c <= count; c++) {
      const r = Math.ceil(count / c)
      const tileW = (W - (c - 1) * gap) / c
      const tileH = (H - (r - 1) * gap) / r
      const s = Math.min(Math.floor(Math.min(tileW, tileH)), cap)
      if (s > bestSize) {
        bestSize = s
        bestCols = c
      }
    }

    setLayout((prev) => {
      if (prev.cols === bestCols && prev.tileSize === bestSize && prev.gap === gap) return prev
      return { cols: bestCols, tileSize: bestSize, gap }
    })
  }, [count])

  useEffect(() => {
    compute()
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(compute)
    ro.observe(el)
    return () => ro.disconnect()
  }, [compute])

  return { containerRef, ...layout }
}
