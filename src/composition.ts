import type { CompositionItem, OutfitComposition } from './model'

export const MIN_COMPOSITION_WIDTH = 12
export const MAX_COMPOSITION_WIDTH = 65
export const compositionBackgrounds = ['paper', 'sage', 'sand'] as const

/** Normalized positions keep the same composition on every screen size. */
export function createComposition(pieceIds: string[]): OutfitComposition {
  const ids = [...new Set(pieceIds)]
  const columns = ids.length <= 4 ? 2 : ids.length <= 9 ? 3 : 4
  const width = ids.length === 1 ? 55 : columns === 2 ? 42 : columns === 3 ? 28 : 20
  const step = columns === 2 ? 48 : columns === 3 ? 31 : 24
  return {
    version: 1,
    background: 'paper',
    items: ids.map((pieceId, index) => ({
      pieceId,
      x: ids.length === 1 ? 22.5 : 5 + (index % columns) * step,
      // Large outfits reuse rows rather than placing items outside the board.
      y: ids.length === 1 ? 12 : 5 + (Math.floor(index / columns) % columns) * step,
      width,
    })),
  }
}

/** Add and remove selected pieces without moving the remaining layers. */
export function syncComposition(composition: OutfitComposition | undefined, pieceIds: string[]): OutfitComposition {
  const defaults = createComposition(pieceIds)
  if (!composition || composition.version !== 1 || !compositionBackgrounds.includes(composition.background)) return defaults
  const selected = new Set(pieceIds)
  const retained = new Set<string>()
  const items: CompositionItem[] = []
  for (const item of composition.items) {
    if (!selected.has(item.pieceId) || retained.has(item.pieceId)) continue
    const width = Number.isFinite(item.width) ? Math.min(MAX_COMPOSITION_WIDTH, Math.max(MIN_COMPOSITION_WIDTH, item.width)) : 28
    items.push({
      pieceId: item.pieceId,
      width,
      x: Number.isFinite(item.x) ? Math.min(100 - width, Math.max(0, item.x)) : 0,
      y: Number.isFinite(item.y) ? Math.min(100 - width, Math.max(0, item.y)) : 0,
    })
    retained.add(item.pieceId)
  }
  items.push(...defaults.items.filter(item => !retained.has(item.pieceId)))
  return { version: 1, background: composition.background, items }
}

/** Validate external data and return only the supported, immutable-by-copy fields. */
export function validateComposition(value: unknown, pieceIds: string[]): OutfitComposition {
  const fail = (): never => { throw new Error('Composição do outfit inválida. Verifica as peças, posições, tamanhos e fundo.') }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail()
  const input = value as Record<string, unknown>
  if (input.version !== 1 || !compositionBackgrounds.some(background => background === input.background) || !Array.isArray(input.items)) return fail()
  const selected = new Set(pieceIds)
  if (input.items.length !== selected.size) return fail()
  const seen = new Set<string>()
  const items: CompositionItem[] = input.items.map((value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fail()
    const item = value as Record<string, unknown>
    if (typeof item.pieceId !== 'string' || !selected.has(item.pieceId) || seen.has(item.pieceId)) return fail()
    if (typeof item.width !== 'number' || !Number.isFinite(item.width) || item.width < MIN_COMPOSITION_WIDTH || item.width > MAX_COMPOSITION_WIDTH) return fail()
    if (typeof item.x !== 'number' || !Number.isFinite(item.x) || item.x < 0 || item.x > 100 - item.width) return fail()
    if (typeof item.y !== 'number' || !Number.isFinite(item.y) || item.y < 0 || item.y > 100 - item.width) return fail()
    seen.add(item.pieceId)
    return { pieceId: item.pieceId, x: item.x, y: item.y, width: item.width }
  })
  return { version: 1, background: input.background as OutfitComposition['background'], items }
}
