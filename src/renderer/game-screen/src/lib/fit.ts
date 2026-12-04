/** The root font size in px, which every rem on the game screen follows. */
export function rootFontPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
}

/**
 * How far to scale content down so it fits its box: never up, never below
 * `minScale`. Used where the content mixes many fixed sizes (the ranking), so
 * scaling the whole block keeps their proportions.
 */
export function fitScale(
  content: { width: number; height: number },
  box: { width: number; height: number },
  minScale = 0
): number {
  if (content.width <= 0 || content.height <= 0) return 1
  const scale = Math.min(1, box.width / content.width, box.height / content.height)
  return Math.max(minScale, scale)
}

/** Largest tile that keeps a board from dwarfing a short category list. */
export function maxTileSize(boardHeight: number): number {
  return Math.floor(boardHeight * 0.42)
}
