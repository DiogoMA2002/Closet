import { categories, moods, validatePiece, type Library, type Piece, type Outfit, type Classification, type Mood } from './model'
import { imageTypes, MAX_IMAGE_SIZE } from './images'
import { snapshot, replaceLibrary } from './storage'
import { validateComposition } from './composition'

export const MAX_BACKUP_SIZE = 100 * 1024 * 1024
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Estrutura do backup inválida.')
  return value as Record<string, unknown>
}
function text(value: unknown, max = 150): string {
  if (typeof value !== 'string' || value.length > max) throw new Error('Texto inválido no backup.')
  return value
}
function identifier(value: unknown) {
  const id = text(value)
  if (!id.trim()) throw new Error('Identificador vazio no backup.')
  return id
}
function list(value: unknown, maximum = 100): string[] {
  if (!Array.isArray(value) || value.length > maximum) throw new Error('Classificações inválidas no backup.')
  return [...new Set(value.map(item => { const label = text(item, 60); if (!label.trim()) throw new Error('Classificação vazia.'); return label }))]
}
function classification(row: Record<string, unknown>): Classification {
  const styles = row.moods === undefined ? undefined : list(row.moods)
  if (styles?.some(style => !moods.includes(style as Mood))) throw new Error('Mood desconhecido no backup.')
  return { colors: list(row.colors), seasons: list(row.seasons), occasions: list(row.occasions), tags: list(row.tags), ...(styles ? { moods: styles as Mood[] } : {}) }
}
function dated(row: Record<string, unknown>) {
  const createdAt = text(row.createdAt), updatedAt = text(row.updatedAt)
  if (!Number.isFinite(Date.parse(createdAt)) || !Number.isFinite(Date.parse(updatedAt))) throw new Error('Data inválida no backup.')
  return { id: identifier(row.id), name: text(row.name), notes: text(row.notes, 5000), createdAt, updatedAt }
}
function uniqueIds(rows: { id: string }[]) {
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Identificadores repetidos no backup.')
}
export function validateBackup(value: unknown): { library: Library; images: Map<string, Blob> } {
  const root = record(value)
  if (root.app !== 'closet' || root.version !== 1) throw new Error('Este ficheiro não é um backup Closet compatível.')
  const data = record(root.library)
  if (!Array.isArray(data.pieces) || !Array.isArray(data.outfits) || data.pieces.length > 10000 || data.outfits.length > 10000) throw new Error('Lista de peças ou outfits inválida.')
  const pieces: Piece[] = data.pieces.map(value => {
    const row = record(value)
    const piece: Piece = { ...dated(row), ...classification(row), category: text(row.category), ...(row.imageId === undefined ? {} : { imageId: identifier(row.imageId) }) }
    if (!categories.includes(piece.category as typeof categories[number])) throw new Error('Categoria desconhecida no backup.')
    validatePiece(piece)
    return piece
  })
  const outfits: Outfit[] = data.outfits.map(value => {
    const row = record(value)
    if (!Array.isArray(row.pieceIds) || row.pieceIds.length > 10000) throw new Error('Peças do outfit inválidas.')
    if (row.favorite !== undefined && typeof row.favorite !== 'boolean') throw new Error('Favorito inválido no backup.')
    const outfit = { ...dated(row), ...classification(row), pieceIds: [...new Set(row.pieceIds.map(identifier))], ...(row.favorite === undefined ? {} : { favorite: row.favorite }) }
    if (!outfit.name.trim()) throw new Error('Outfit sem nome.')
    return { ...outfit, ...(row.composition === undefined ? {} : { composition: validateComposition(row.composition, outfit.pieceIds) }) }
  })
  uniqueIds(pieces); uniqueIds(outfits)
  const pieceIds = new Set(pieces.map(piece => piece.id))
  if (outfits.some(outfit => outfit.pieceIds.some(id => !pieceIds.has(id)))) throw new Error('O backup contém outfits com peças em falta.')
  const images = new Map<string, Blob>()
  const imageData = record(root.images)
  for (const [id, value] of Object.entries(imageData)) {
    identifier(id)
    const row = record(value), type = text(row.type), base64 = text(row.data, Math.ceil(MAX_IMAGE_SIZE / 3) * 4)
    if (!imageTypes.includes(type) || !base64 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new Error('Imagem inválida no backup.')
    let decoded: string
    try { decoded = atob(base64) } catch { throw new Error('Fotografia corrompida no backup.') }
    if (!decoded.length || decoded.length > MAX_IMAGE_SIZE) throw new Error('Tamanho da fotografia inválido.')
    images.set(id, new Blob([Uint8Array.from(decoded, char => char.charCodeAt(0))], { type }))
  }
  if (pieces.some(piece => piece.imageId && !images.has(piece.imageId))) throw new Error('Faltam fotografias no backup.')
  const referenced = new Set(pieces.flatMap(piece => piece.imageId ? [piece.imageId] : []))
  if (referenced.size !== pieces.filter(piece => piece.imageId).length) throw new Error('Uma fotografia não pode pertencer a várias peças.')
  for (const id of images.keys()) if (!referenced.has(id)) throw new Error('O backup contém fotografias sem peça associada.')
  const tags = [...new Set([...list(data.tags, 10000), ...pieces.flatMap(p => p.tags), ...outfits.flatMap(o => o.tags)])]
  return { library: { pieces, outfits, tags }, images }
}
export async function exportBackup(): Promise<Blob> {
  const { library, images } = await snapshot()
  const encoded: Record<string, { type: string; data: string }> = Object.create(null)
  let bytes = 0
  for (const [id, blob] of images) {
    bytes += blob.size
    if (bytes * 4 / 3 > MAX_BACKUP_SIZE - 5 * 1024 * 1024) throw new Error('O armário excede o limite de exportação de 100 MiB.')
    const buffer = new Uint8Array(await blob.arrayBuffer())
    let binary = ''
    for (let offset = 0; offset < buffer.length; offset += 8192) binary += String.fromCharCode(...buffer.subarray(offset, offset + 8192))
    encoded[id] = { type: blob.type, data: btoa(binary) }
  }
  const backup = new Blob([JSON.stringify({ app: 'closet', version: 1, exportedAt: new Date().toISOString(), library, images: encoded })], { type: 'application/json' })
  if (backup.size > MAX_BACKUP_SIZE) throw new Error('O backup excede o limite de 100 MiB.')
  return backup
}
export async function prepareImport(file: File) {
  if (file.size > MAX_BACKUP_SIZE) throw new Error('O backup deve ter até 100 MiB.')
  let value: unknown
  try { value = JSON.parse(await file.text()) } catch { throw new Error('O ficheiro não contém JSON válido.') }
  const prepared = validateBackup(value)
  for (const image of prepared.images.values()) {
    let bitmap: ImageBitmap
    try { bitmap = await createImageBitmap(image) } catch { throw new Error('O backup contém uma fotografia que não pode ser lida.') }
    const pixels = bitmap.width * bitmap.height
    bitmap.close()
    if (pixels > 80_000_000) throw new Error('O backup contém uma fotografia com resolução excessiva.')
  }
  return prepared
}
export const restoreBackup = (prepared: Awaited<ReturnType<typeof prepareImport>>) => replaceLibrary(prepared.library, prepared.images)
