import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyLibrary, filterEntries, defaultFilters, readFilters, saveFilters, type Piece, type Outfit } from '../../src/model'
import { database, deletePiece, loadLibrary, replaceLibrary, saveOutfit, savePiece, snapshot, changeTag } from '../../src/storage'
import { validateBackup, exportBackup } from '../../src/backup'

const piece = (id = 'p1'): Piece => ({ id, name: 'Camisa azul', category: 'Tops', colors: ['Azul'], seasons: ['Verão'], occasions: ['Trabalho'], tags: ['favorito'], notes: '', createdAt: '2026-11-28T10:00:00.000Z', updatedAt: '2026-11-28T10:00:00.000Z' })
const outfit = (): Outfit => { const { category: _category, ...common } = piece('o1'); return { ...common, name: 'Segunda-feira', pieceIds: ['p1'] } }
beforeEach(async () => { vi.unstubAllGlobals(); await replaceLibrary(emptyLibrary(), new Map()) })

describe('peças e transações', () => {
  it('guarda a imagem e substitui-a sem deixar a anterior', async () => {
    await savePiece(piece(), new Blob(['original'], { type: 'image/png' }))
    const first = (await loadLibrary()).pieces[0]
    await savePiece({ ...first, name: 'Camisa editada' }, new Blob(['nova'], { type: 'image/png' }))
    const state = await snapshot()
    expect(state.images.size).toBe(1)
    expect(state.images.has(first.imageId!)).toBe(false)
    expect(await [...state.images.values()][0].text()).toBe('nova')
    expect(state.library.pieces[0].name).toBe('Camisa editada')
  })
  it('remove a peça e a imagem e preserva o outfit vazio', async () => {
    await savePiece(piece(), new Blob(['x'], { type: 'image/png' })); await saveOutfit(outfit())
    await deletePiece('p1')
    const state = await snapshot()
    expect(state.library.pieces).toHaveLength(0)
    expect(state.images.size).toBe(0)
    expect(state.library.outfits[0].pieceIds).toEqual([])
  })
  it('rejeita peças inválidas sem alterar dados anteriores', async () => {
    await savePiece(piece())
    await expect(savePiece({ ...piece(), name: ' ' })).rejects.toThrow()
    expect((await loadLibrary()).pieces[0].name).toBe('Camisa azul')
  })
  it('aborta uma operação inválida e mantém a imagem anterior', async () => {
    await savePiece(piece(), new Blob(['x'], { type: 'image/png' }))
    const before = await snapshot()
    await expect(saveOutfit({ ...outfit(), pieceIds: ['inexistente'] })).rejects.toThrow()
    expect(await snapshot()).toEqual(before)
  })
  it('não perde peças em gravações concorrentes', async () => {
    await Promise.all([savePiece(piece('a')), savePiece(piece('b'))])
    expect((await loadLibrary()).pieces).toHaveLength(2)
  })
  it('renomeia e remove etiquetas em peças e outfits', async () => {
    await savePiece(piece()); await saveOutfit(outfit())
    await changeTag('favorito', 'novo')
    expect((await loadLibrary()).outfits[0].tags).toEqual(['novo'])
    await changeTag('novo', '')
    expect((await loadLibrary()).pieces[0].tags).toEqual([])
  })
  it('preserva registos quando uma escrita falha depois de limpar imagens', async () => {
    await savePiece(piece(), new Blob(['x']))
    const before = await snapshot()
    // A function cannot be structured-cloned; this forces a real IndexedDB transaction abort.
    await expect(replaceLibrary({ ...emptyLibrary(), invalid: () => {} } as unknown as ReturnType<typeof emptyLibrary>, new Map())).rejects.toThrow()
    expect(await snapshot()).toEqual(before)
  })
})

describe('filtros e preferências', () => {
  it('combina dimensões, ignora maiúsculas e ordena por nome', () => {
    expect(filterEntries([piece()], { ...defaultFilters, query: 'CAMISA', color: 'Azul', season: 'Verão', occasion: 'Trabalho', tag: 'favorito' })).toHaveLength(1)
    expect(filterEntries([piece()], { ...defaultFilters, color: 'Preto' })).toHaveLength(0)
    expect(filterEntries([{ ...piece('a'), name: 'Z' }, { ...piece('b'), name: 'A' }], { ...defaultFilters, sort: 'name' }).map(p => p.name)).toEqual(['A', 'Z'])
  })
  it('mantém o armário utilizável sem localStorage', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } })
    expect(readFilters()).toEqual(defaultFilters)
    expect(() => saveFilters(defaultFilters)).not.toThrow()
  })
})

describe('backups', () => {
  it('exporta e valida registos e fotografias sem perdas', async () => {
    await savePiece(piece(), new Blob(['image bytes'], { type: 'image/png' })); await saveOutfit(outfit())
    const backup = JSON.parse(await (await exportBackup()).text())
    const prepared = validateBackup(backup)
    expect(prepared.library).toEqual(await loadLibrary())
    expect(await [...prepared.images.values()][0].text()).toBe('image bytes')
  })
  it('rejeita versão desconhecida e referências quebradas', async () => {
    expect(() => validateBackup({ app: 'closet', version: 99 })).toThrow(/compatível/)
    await savePiece(piece()); await saveOutfit(outfit())
    const backup = JSON.parse(await (await exportBackup()).text())
    backup.library.pieces = []
    expect(() => validateBackup(backup)).toThrow(/em falta/)
  })
  it('rejeita identificadores repetidos e fotografias ausentes', async () => {
    await savePiece(piece())
    const backup = JSON.parse(await (await exportBackup()).text())
    backup.library.pieces.push(backup.library.pieces[0])
    expect(() => validateBackup(backup)).toThrow(/repetidos/)
    backup.library.pieces.pop(); backup.library.pieces[0].imageId = 'missing'
    expect(() => validateBackup(backup)).toThrow(/fotografias/)
  })
  it('preserva o esquema e dados ao reabrir a ligação', async () => {
    await savePiece(piece())
    expect((await database()).version).toBe(1)
    expect((await loadLibrary()).pieces[0].id).toBe('p1')
  })
})
