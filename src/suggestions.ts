import type { Library, Mood, Piece, Outfit } from './model'

export interface SuggestionOptions { mood: Mood; season: string; occasion: string }
export interface Suggestion { pieces: Piece[]; score: number; key: string; reasons: string[] }
const tops = new Set(['Tops', 'Camisolas'])
const bottoms = new Set(['Calças', 'Saias'])
const neutrals = new Set(['Preto', 'Branco', 'Bege', 'Cinzento', 'Castanho'])
const moodTags: Record<Mood, string[]> = {
  'Descontraído': ['casual', 'básico', 'dia a dia', 'descontraído'],
  'Elegante': ['clássico', 'elegante', 'formal', 'linho'],
  'Criativo': ['criativo', 'vintage', 'padrão', 'colorido'],
  'Confortável': ['confortável', 'desporto', 'básico', 'malha'],
}
export const suggestionKey = (pieces: Piece[]) => pieces.map(piece => piece.id).sort().join('|')
export function eligible(piece: Piece, options: SuggestionOptions) {
  return (!options.season || !piece.seasons.length || piece.seasons.includes(options.season))
    && (!options.occasion || !piece.occasions.length || piece.occasions.includes(options.occasion))
}
function hash(value: string) {
  let result = 2166136261
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619)
  return (result >>> 0) / 4294967296
}
function affinity(piece: Piece, options: SuggestionOptions, favorites: Set<string>) {
  const explicit = piece.moods || []
  let score = explicit.includes(options.mood) ? 7 : explicit.length ? -2 : 0
  score += piece.tags.filter(tag => moodTags[options.mood].includes(tag.toLocaleLowerCase('pt'))).length * 2
  if (piece.tags.some(tag => tag.toLocaleLowerCase('pt') === 'favorito')) score += 1
  if (options.season && piece.seasons.includes(options.season)) score += 2
  if (options.occasion && piece.occasions.includes(options.occasion)) score += 3
  if (favorites.has(piece.id)) score += 3
  if (options.mood === 'Elegante' && ['Casacos', 'Vestidos'].includes(piece.category)) score += 1
  return score
}
export function paletteScore(pieces: Piece[], mood: Mood) {
  const palette = new Set(pieces.flatMap(piece => piece.colors))
  const accents = [...palette].filter(color => !neutrals.has(color))
  if (!palette.size) return 0
  if (mood === 'Criativo') return Math.min(accents.length, 3) * 2
  return accents.length <= 1 ? 5 : accents.length === 2 ? 2 : -3
}
function coldEnough(pieces: Piece[], season: string) {
  return season !== 'Inverno' || pieces.some(piece => piece.category === 'Casacos' || piece.category === 'Camisolas')
}
export function generateSuggestions(library: Library, options: SuggestionOptions, excluded = new Set<string>(), seed = 0): { suggestions: Suggestion[]; message: string } {
  const favorites = new Set(library.outfits.filter(outfit => outfit.favorite).flatMap(outfit => outfit.pieceIds))
  const scored = library.pieces.filter(piece => eligible(piece, options)).map(piece => ({ piece, score: affinity(piece, options, favorites) + hash(`${seed}:${piece.id}`) * 5 }))
    .sort((a, b) => b.score - a.score)
  const pool = (test: (piece: Piece) => boolean) => scored.filter(({ piece }) => test(piece)).slice(0, 16).map(({ piece }) => piece)
  const upper = pool(piece => tops.has(piece.category)), lower = pool(piece => bottoms.has(piece.category))
  const dresses = pool(piece => piece.category === 'Vestidos'), shoes = pool(piece => piece.category === 'Calçado')
  const coats = pool(piece => piece.category === 'Casacos'), extras = pool(piece => piece.category === 'Acessórios')
  if (!shoes.length) return { suggestions: [], message: 'Falta calçado compatível com os filtros. Adiciona uma peça ou experimenta outra estação/ocasião.' }
  let candidates: Piece[][] = [...dresses.map(piece => [piece]), ...upper.flatMap(top => lower.map(bottom => [top, bottom]))]
  if (!candidates.length) return { suggestions: [], message: 'Precisas de um vestido ou de uma parte de cima e uma parte de baixo compatíveis com os filtros.' }
  const saved = new Set(library.outfits.map(outfit => [...outfit.pieceIds].sort().join('|')))
  const score = (pieces: Piece[]) => pieces.reduce((sum, piece) => sum + affinity(piece, options, favorites), 0) / Math.sqrt(pieces.length)
    + paletteScore(pieces, options.mood) + hash(`${seed}:${suggestionKey(pieces)}`) * 5
    - (saved.has(suggestionKey(pieces)) ? 7 : 0)
  // Bounded beam search avoids a Cartesian explosion in large wardrobes.
  const narrow = (combinations: Piece[][]) => combinations.sort((a, b) => score(b) - score(a)).slice(0, 100)
  candidates = narrow(candidates.flatMap(base => shoes.map(shoe => [...base, shoe])))
  candidates = narrow(candidates.flatMap(base => [base, ...coats.map(coat => [...base, coat])]).filter(base => coldEnough(base, options.season)))
  if (!candidates.length) return { suggestions: [], message: 'Para o inverno, adiciona uma camisola ou casaco compatível. As sugestões de inverno incluem sempre uma camada quente.' }
  candidates = candidates.flatMap(base => [base, ...extras.map(extra => [...base, extra])])
  const unique = new Map<string, Piece[]>()
  for (const pieces of candidates) if (!excluded.has(suggestionKey(pieces))) unique.set(suggestionKey(pieces), pieces)
  const remaining = [...unique.values()]
  const selected: Suggestion[] = []
  while (selected.length < 3 && remaining.length) {
    const diversityScore = (pieces: Piece[]) => {
      const ids = new Set(pieces.map(piece => piece.id))
      const overlap = selected.reduce((max, previous) => Math.max(max, previous.pieces.filter(piece => ids.has(piece.id)).length / Math.max(previous.pieces.length, pieces.length)), 0)
      return score(pieces) - overlap * 12
    }
    remaining.sort((a, b) => diversityScore(b) - diversityScore(a))
    const pieces = remaining.shift()!
    const reasons = [options.season ? `Peças compatíveis com ${options.season.toLocaleLowerCase('pt')}.` : 'Sem restrição de estação.']
    if (pieces.some(piece => piece.moods?.includes(options.mood) || piece.tags.some(tag => moodTags[options.mood].includes(tag.toLocaleLowerCase('pt'))))) reasons.push(`Prioriza o estilo ${options.mood.toLocaleLowerCase('pt')}.`)
    if (options.occasion) reasons.push(`Ocasião: ${options.occasion}. Peças sem ocasião definida também são consideradas.`)
    if (pieces.some(piece => favorites.has(piece.id))) reasons.push('Inclui peças dos teus outfits favoritos.')
    reasons.push(options.mood === 'Criativo' ? 'Dá preferência a mais variedade de cores.' : 'Dá preferência a cores neutras e poucos contrastes.')
    selected.push({ pieces, score: score(pieces), key: suggestionKey(pieces), reasons })
  }
  return { suggestions: selected, message: selected.length < 3 ? selected.length ? 'Estas são as combinações disponíveis nesta ronda. Mais peças ou filtros diferentes dão mais opções.' : 'Não há outras combinações nesta ronda. Recomeça ou altera os filtros.' : '' }
}
export function swapPiece(suggestion: Suggestion, pieceId: string, library: Library, options: SuggestionOptions): Suggestion | undefined {
  const original = suggestion.pieces.find(piece => piece.id === pieceId)
  if (!original) return
  const group = (piece: Piece) => tops.has(piece.category) ? 'top' : bottoms.has(piece.category) ? 'bottom' : piece.category
  const favorites = new Set(library.outfits.filter(outfit => outfit.favorite).flatMap(outfit => outfit.pieceIds))
  const alternatives = library.pieces.filter(piece => group(piece) === group(original) && eligible(piece, options) && !suggestion.pieces.some(current => current.id === piece.id))
    .map(piece => suggestion.pieces.map(current => current.id === pieceId ? piece : current))
    .filter(pieces => coldEnough(pieces, options.season))
    .sort((a, b) => (b.reduce((sum, p) => sum + affinity(p, options, favorites), 0) + paletteScore(b, options.mood)) - (a.reduce((sum, p) => sum + affinity(p, options, favorites), 0) + paletteScore(a, options.mood)))
  const pieces = alternatives[0]
  return pieces ? { ...suggestion, pieces, key: suggestionKey(pieces), reasons: [...suggestion.reasons.filter(reason => !reason.startsWith('Troca:')), `Troca: ${original.name} substituída por ${pieces.find(piece => !suggestion.pieces.includes(piece))!.name}.`] } : undefined
}
export function suggestedOutfit(suggestion: Suggestion, options: SuggestionOptions): Outfit {
  const now = new Date().toISOString()
  return { id: crypto.randomUUID(), name: `${options.mood}${options.occasion ? ` · ${options.occasion}` : ''}`, pieceIds: suggestion.pieces.map(piece => piece.id), colors: [...new Set(suggestion.pieces.flatMap(piece => piece.colors))], seasons: options.season ? [options.season] : [], occasions: options.occasion ? [options.occasion] : [], tags: [], moods: [options.mood], notes: 'Sugestão criada no browser a partir das classificações do armário.', createdAt: now, updatedAt: now }
}
