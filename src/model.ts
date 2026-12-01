export const categories = ['Tops', 'Camisolas', 'Casacos', 'Calças', 'Saias', 'Vestidos', 'Calçado', 'Acessórios'] as const
export const seasons = ['Primavera', 'Verão', 'Outono', 'Inverno']
export const occasions = ['Dia a dia', 'Trabalho', 'Festa', 'Desporto', 'Viagem']
export const colors = ['Preto', 'Branco', 'Bege', 'Cinzento', 'Azul', 'Verde', 'Rosa', 'Vermelho', 'Castanho', 'Amarelo', 'Roxo', 'Laranja']
export const moods = ['Descontraído', 'Elegante', 'Criativo', 'Confortável'] as const
export type Mood = typeof moods[number]
export interface Classification { colors: string[]; seasons: string[]; occasions: string[]; tags: string[]; moods?: Mood[] }
export interface Piece extends Classification { id: string; name: string; category: string; notes: string; imageId?: string; createdAt: string; updatedAt: string }
export interface CompositionItem { pieceId: string; x: number; y: number; width: number }
export interface OutfitComposition { version: 1; background: 'paper' | 'sage' | 'sand'; items: CompositionItem[] }
export interface Outfit extends Classification { id: string; name: string; notes: string; pieceIds: string[]; createdAt: string; updatedAt: string; favorite?: boolean; composition?: OutfitComposition }
export interface Library { pieces: Piece[]; outfits: Outfit[]; tags: string[] }
export const emptyLibrary = (): Library => ({ pieces: [], outfits: [], tags: [] })
export const splitTags = (value: string) => [...new Set(value.split(',').map(x => x.trim()).filter(Boolean))]
export type Filters = { query: string; category: string; color: string; season: string; occasion: string; tag: string; sort: string }
export const defaultFilters: Filters = { query: '', category: '', color: '', season: '', occasion: '', tag: '', sort: 'recent' }
export function filterEntries<T extends Classification & { name: string; createdAt: string; category?: string }>(entries: T[], filters: Filters): T[] {
  return entries.filter(item => item.name.toLocaleLowerCase('pt').includes(filters.query.trim().toLocaleLowerCase('pt'))
    && (!filters.category || item.category === filters.category)
    && (!filters.color || item.colors.includes(filters.color))
    && (!filters.season || item.seasons.length === 0 || item.seasons.includes(filters.season))
    && (!filters.occasion || item.occasions.includes(filters.occasion))
    && (!filters.tag || item.tags.includes(filters.tag)))
    .sort((a, b) => filters.sort === 'name' ? a.name.localeCompare(b.name, 'pt') : b.createdAt.localeCompare(a.createdAt))
}
export function validatePiece(piece: Piece) {
  if (!piece.name.trim() || piece.name.length > 150) throw new Error('Indica um nome com 1 a 150 caracteres.')
  if (!categories.includes(piece.category as typeof categories[number])) throw new Error('Escolhe uma categoria válida.')
  if (piece.notes.length > 5000) throw new Error('As notas podem ter até 5000 caracteres.')
}
export function readFilters(): Filters {
  try {
    const stored = JSON.parse(localStorage.getItem('closet.preferences.v1') || '{}')
    return Object.fromEntries(Object.entries(defaultFilters).map(([key, value]) => [key, typeof stored?.[key] === 'string' ? stored[key] : value])) as Filters
  } catch { return { ...defaultFilters } }
}
export function saveFilters(filters: Filters) {
  try { localStorage.setItem('closet.preferences.v1', JSON.stringify(filters)) } catch { /* Preferences are optional; the wardrobe remains usable. */ }
}
