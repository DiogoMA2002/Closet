import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createComposition, syncComposition, validateComposition } from '../../src/composition'
import { emptyLibrary, type Outfit, type OutfitComposition, type Piece } from '../../src/model'
import { deletePiece, loadLibrary, replaceLibrary, saveOutfit, savePiece } from '../../src/storage'
import { exportBackup, validateBackup } from '../../src/backup'

const date = '2026-11-28T10:00:00.000Z'
const makePiece = (id: string): Piece => ({ id, name: id, category: 'Tops', colors: [], seasons: [], occasions: [], tags: [], notes: '', createdAt: date, updatedAt: date })
const makeOutfit = (pieceIds = ['a', 'b']): Outfit => ({ id: 'outfit', name: 'Composição', pieceIds, colors: [], seasons: [], occasions: [], tags: [], notes: '', createdAt: date, updatedAt: date })
const custom = (): OutfitComposition => ({ version: 1, background: 'sage', items: [{ pieceId: 'b', x: 12.5, y: 23.4, width: 35 }, { pieceId: 'a', x: 0, y: 0, width: 65 }] })

beforeEach(async () => { await replaceLibrary(emptyLibrary(), new Map()) })

describe('composição normalizada', () => {
  it('cria posições válidas para conjuntos pequenos, grandes e vazios', () => {
    for (const count of [0, 1, 2, 4, 9, 16, 30]) {
      const ids = Array.from({ length: count }, (_, index) => `piece-${index}`)
      const composition = createComposition(ids)
      expect(validateComposition(composition, ids)).toEqual(composition)
      expect(composition.items).toHaveLength(count)
    }
  })

  it('sincroniza seleção preservando posições e ordem de sobreposição', () => {
    const original = custom()
    const saved = structuredClone(original)
    const result = syncComposition(original, ['a', 'b', 'c'])
    expect(result.items.slice(0, 2)).toEqual(original.items)
    expect(result.items.map(item => item.pieceId)).toEqual(['b', 'a', 'c'])
    expect(result.background).toBe('sage')
    expect(original).toEqual(saved)
    result.items[0].x = 42
    expect(original.items[0].x).toBe(12.5)
  })

  it('remove peças desmarcadas sem recentrar as restantes', () => {
    const original = custom()
    expect(syncComposition(original, ['a']).items).toEqual([original.items[1]])
    expect(syncComposition(original, []).items).toEqual([])
    expect(syncComposition(undefined, ['a'])).toEqual(createComposition(['a']))
  })

  it('aceita as posições e tamanhos extremos permitidos', () => {
    const composition = { version: 1, background: 'sand', items: [{ pieceId: 'a', x: 88, y: 88, width: 12 }, { pieceId: 'b', x: 35, y: 35, width: 65 }] }
    expect(validateComposition(composition, ['a', 'b'])).toEqual(composition)
  })

  it.each([
    ['versão', { ...custom(), version: 2 }],
    ['fundo', { ...custom(), background: 'url(https://example.com)' }],
    ['tamanho pequeno', { ...custom(), items: [{ pieceId: 'a', x: 0, y: 0, width: 11 }, custom().items[0]] }],
    ['tamanho grande', { ...custom(), items: [{ pieceId: 'a', x: 0, y: 0, width: 66 }, custom().items[0]] }],
    ['posição negativa', { ...custom(), items: [{ pieceId: 'a', x: -1, y: 0, width: 30 }, custom().items[0]] }],
    ['posição além do bordo', { ...custom(), items: [{ pieceId: 'a', x: 71, y: 0, width: 30 }, custom().items[0]] }],
    ['altura além do bordo', { ...custom(), items: [{ pieceId: 'a', x: 0, y: 71, width: 30 }, custom().items[0]] }],
    ['NaN', { ...custom(), items: [{ pieceId: 'a', x: NaN, y: 0, width: 30 }, custom().items[0]] }],
    ['infinito', { ...custom(), items: [{ pieceId: 'a', x: 0, y: 0, width: Infinity }, custom().items[0]] }],
    ['número em texto', { ...custom(), items: [{ pieceId: 'a', x: '0', y: 0, width: 30 }, custom().items[0]] }],
    ['peça externa', { ...custom(), items: [{ ...custom().items[0], pieceId: 'other' }, custom().items[1]] }],
    ['peça repetida', { ...custom(), items: [custom().items[0], custom().items[0]] }],
    ['peça em falta', { ...custom(), items: [custom().items[0]] }],
    ['lista inválida', { ...custom(), items: {} }],
    ['valor nulo', null],
  ])('rejeita %s sem normalizar silenciosamente dados externos', (_name, value) => {
    expect(() => validateComposition(value, ['a', 'b'])).toThrow(/Composição/)
  })
})

describe('persistência e backups da composição', () => {
  async function prepare() {
    await savePiece(makePiece('a')); await savePiece(makePiece('b'))
    await saveOutfit({ ...makeOutfit(), composition: custom() })
  }

  it('guarda posições, fundo e camadas e inclui-os no backup', async () => {
    await prepare()
    const before = await loadLibrary()
    const backup = validateBackup(JSON.parse(await (await exportBackup()).text()))
    expect(before.outfits[0].composition).toEqual(custom())
    expect(backup.library.outfits[0].composition).toEqual(custom())
    await replaceLibrary(emptyLibrary(), new Map())
    await replaceLibrary(backup.library, backup.images)
    expect((await loadLibrary()).outfits[0].composition).toEqual(custom())
  })

  it('mantém backups antigos e outfits sem composição compatíveis', async () => {
    await savePiece(makePiece('a')); await savePiece(makePiece('b'))
    await saveOutfit(makeOutfit())
    const backup = validateBackup(JSON.parse(await (await exportBackup()).text()))
    expect(backup.library.outfits[0]).not.toHaveProperty('composition')
    expect(syncComposition(backup.library.outfits[0].composition, ['a', 'b']).items).toHaveLength(2)
  })

  it('rejeita uma gravação inválida e mantém o snapshot guardado', async () => {
    await prepare()
    const before = await loadLibrary()
    const invalid = { ...custom(), items: [{ ...custom().items[0], x: 99 }, custom().items[1]] }
    await expect(saveOutfit({ ...makeOutfit(), name: 'Não guardar', composition: invalid })).rejects.toThrow(/Composição/)
    expect(await loadLibrary()).toEqual(before)
  })

  it('a validação não mantém referências mutáveis aos dados fornecidos', () => {
    const original = custom(), validated = validateComposition(original, ['a', 'b'])
    validated.items[0].width = 20
    expect(original.items[0].width).toBe(35)
  })

  it('rejeita composição inválida de backup sem alterar a base de dados', async () => {
    await prepare()
    const before = await loadLibrary()
    const raw = JSON.parse(await (await exportBackup()).text())
    raw.library.outfits[0].composition.items[0].pieceId = 'outside'
    expect(() => validateBackup(raw)).toThrow(/Composição/)
    expect(await loadLibrary()).toEqual(before)
  })

  it('apagar uma peça remove a sua camada e preserva o outfit vazio', async () => {
    await prepare()
    await deletePiece('a')
    expect((await loadLibrary()).outfits[0].composition).toEqual({ ...custom(), items: [custom().items[0]] })
    await deletePiece('b')
    const stored = (await loadLibrary()).outfits[0]
    expect(stored.pieceIds).toEqual([])
    expect(stored.composition).toEqual({ version: 1, background: 'sage', items: [] })
    const backup = validateBackup(JSON.parse(await (await exportBackup()).text()))
    expect(backup.library.outfits[0]).toEqual(stored)
  })
})
