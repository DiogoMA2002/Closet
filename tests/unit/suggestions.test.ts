import { describe, expect, it } from 'vitest'
import { generateSuggestions, paletteScore, suggestionKey, suggestedOutfit, swapPiece, type SuggestionOptions } from '../../src/suggestions'
import { emptyLibrary, type Piece, type Library } from '../../src/model'
import { validateBackup } from '../../src/backup'

const options: SuggestionOptions = { mood: 'Descontraído', season: 'Verão', occasion: 'Dia a dia' }
const make = (id: string, category: string, extra: Partial<Piece> = {}): Piece => ({ id, name: id, category, colors: ['Branco'], seasons: [], occasions: [], tags: [], notes: '', createdAt: '2026-11-28T10:00:00Z', updatedAt: '2026-11-28T10:00:00Z', ...extra })
function wardrobe(): Library {
  return { ...emptyLibrary(), pieces: [make('top1', 'Tops'), make('top2', 'Tops'), make('bottom1', 'Calças'), make('bottom2', 'Saias'), make('dress', 'Vestidos'), make('shoe1', 'Calçado'), make('shoe2', 'Calçado'), make('coat', 'Casacos'), make('bag', 'Acessórios')] }
}
describe('sugestões locais', () => {
  it('cria três combinações únicas com base completa e calçado', () => {
    const { suggestions } = generateSuggestions(wardrobe(), options)
    expect(suggestions).toHaveLength(3)
    expect(new Set(suggestions.map(s => s.key)).size).toBe(3)
    for (const { pieces } of suggestions) {
      expect(pieces.some(p => p.category === 'Calçado')).toBe(true)
      if (pieces.some(p => p.category === 'Vestidos')) expect(pieces.some(p => ['Tops', 'Calças', 'Saias'].includes(p.category))).toBe(false)
      else { expect(pieces.some(p => p.category === 'Tops')).toBe(true); expect(pieces.some(p => ['Calças', 'Saias'].includes(p.category))).toBe(true) }
      expect(new Set(pieces.map(p => p.id)).size).toBe(pieces.length)
    }
  })
  it('respeita estação e ocasião sem excluir peças sem classificações', () => {
    const library = wardrobe()
    library.pieces.push(make('winter', 'Tops', { seasons: ['Inverno'] }), make('party', 'Tops', { occasions: ['Festa'] }))
    const all = generateSuggestions(library, options).suggestions.flatMap(s => s.pieces)
    expect(all.some(p => p.id === 'winter' || p.id === 'party')).toBe(false)
    expect(all.some(p => p.id === 'top1' || p.id === 'top2' || p.id === 'dress')).toBe(true)
  })
  it('explica a falta de calçado e de uma base de roupa', () => {
    expect(generateSuggestions({ ...emptyLibrary(), pieces: [make('top', 'Tops')] }, options).message).toContain('calçado')
    expect(generateSuggestions({ ...emptyLibrary(), pieces: [make('shoe', 'Calçado')] }, options).message).toContain('vestido')
  })
  it('exige uma camisola ou casaco no inverno', () => {
    const library = wardrobe(); library.pieces = library.pieces.filter(p => p.category !== 'Casacos')
    const winter = { ...options, season: 'Inverno' }
    expect(generateSuggestions(library, winter).suggestions).toHaveLength(0)
    library.pieces.push(make('knit', 'Camisolas'))
    const results = generateSuggestions(library, winter).suggestions
    expect(results.length).toBeGreaterThan(0)
    expect(results.every(s => s.pieces.some(p => p.id === 'knit'))).toBe(true)
  })
  it('não repete combinações da ronda anterior e permite recomeçar', () => {
    const library = wardrobe(), first = generateSuggestions(library, options)
    const excluded = new Set(first.suggestions.map(s => s.key))
    const next = generateSuggestions(library, options, excluded, 1)
    expect(next.suggestions).toHaveLength(3)
    expect(next.suggestions.some(s => excluded.has(s.key))).toBe(false)
    expect(generateSuggestions(library, options).suggestions.map(s => s.key)).toEqual(first.suggestions.map(s => s.key))
  })
  it('prioriza o mood explicitamente definido nas peças', () => {
    const library = { ...emptyLibrary(), pieces: [make('elegant', 'Tops', { moods: ['Elegante'] }), make('casual', 'Tops', { moods: ['Descontraído'] }), make('bottom', 'Calças'), make('shoe', 'Calçado')] }
    expect(generateSuggestions(library, { ...options, mood: 'Elegante' }).suggestions[0].pieces.some(p => p.id === 'elegant')).toBe(true)
    expect(generateSuggestions(library, options).suggestions[0].pieces.some(p => p.id === 'casual')).toBe(true)
  })
  it('usa favoritos como preferência e explica a escolha', () => {
    const library = wardrobe()
    const initial = generateSuggestions(library, options).suggestions[0]
    library.outfits.push({ ...suggestedOutfit(initial, options), favorite: true })
    expect(generateSuggestions(library, options).suggestions.some(s => s.reasons.some(reason => reason.includes('favoritos')))).toBe(true)
  })
  it('favorece paletas simples ou cores variadas conforme o mood', () => {
    const neutral = [make('a', 'Tops', { colors: ['Branco'] }), make('b', 'Calças', { colors: ['Bege'] })]
    const vibrant = [make('a', 'Tops', { colors: ['Rosa', 'Azul'] }), make('b', 'Calças', { colors: ['Verde'] })]
    expect(paletteScore(neutral, 'Elegante')).toBeGreaterThan(paletteScore(vibrant, 'Elegante'))
    expect(paletteScore(vibrant, 'Criativo')).toBeGreaterThan(paletteScore(neutral, 'Criativo'))
  })
  it('troca apenas uma peça por uma alternativa da mesma função', () => {
    const library = wardrobe(), suggestion = generateSuggestions(library, options).suggestions[0]
    const shoe = suggestion.pieces.find(p => p.category === 'Calçado')!
    const swapped = swapPiece(suggestion, shoe.id, library, options)!
    expect(swapped.key).not.toBe(suggestion.key)
    expect(swapped.pieces.filter(p => !suggestion.pieces.includes(p))).toHaveLength(1)
    expect(swapped.pieces.find(p => !suggestion.pieces.includes(p))?.category).toBe('Calçado')
    expect(swapPiece(suggestion, 'absent', library, options)).toBeUndefined()
  })
  it('produz um rascunho sem alterar o armário nem os favoritos', () => {
    const library = wardrobe(), suggestion = generateSuggestions(library, options).suggestions[0]
    const draft = suggestedOutfit(suggestion, options)
    expect(library.outfits).toHaveLength(0)
    expect(draft.moods).toEqual(['Descontraído'])
    expect(draft.pieceIds.slice().sort().join('|')).toBe(suggestionKey(suggestion.pieces))
  })
  it('mantém moods e favoritos nos backups e aceita backups anteriores', () => {
    const library = wardrobe()
    library.pieces[0].moods = ['Confortável']
    library.outfits = [{ ...suggestedOutfit(generateSuggestions(library, options).suggestions[0], options), favorite: true }]
    const restored = validateBackup({ app: 'closet', version: 1, library, images: {} }).library
    expect(restored.pieces[0].moods).toEqual(['Confortável'])
    expect(restored.outfits[0].favorite).toBe(true)
    expect(validateBackup({ app: 'closet', version: 1, library: wardrobe(), images: {} }).library.pieces).toHaveLength(9)
  })
})
