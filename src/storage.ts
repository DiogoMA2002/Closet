import { openDB, type DBSchema } from 'idb'
import { emptyLibrary, validatePiece, type Library, type Piece, type Outfit } from './model'
import { syncComposition, validateComposition } from './composition'

interface ClosetDB extends DBSchema {
  library: { key: string; value: Library }
  images: { key: string; value: Blob }
}
export const DATABASE_NAME = 'closet.wardrobe.v1'
let connection: ReturnType<typeof openDB<ClosetDB>> | undefined
export function database() {
  if (!connection) connection = openDB<ClosetDB>(DATABASE_NAME, 1, {
    upgrade(db) { db.createObjectStore('library'); db.createObjectStore('images') },
    blocking() { void connection?.then(db => db.close()); connection = undefined },
    terminated() { connection = undefined },
  }).catch(error => { connection = undefined; throw error })
  return connection
}
export async function loadLibrary() { return (await (await database()).get('library', 'main')) || emptyLibrary() }
export async function getImage(id: string) { return (await database()).get('images', id) }

async function mutate(change: (library: Library) => void, image?: { id: string; blob: Blob }, removeImage?: (library: Library) => string | undefined) {
  const db = await database()
  const tx = db.transaction(['library', 'images'], 'readwrite')
  try {
    const library = await tx.objectStore('library').get('main') || emptyLibrary()
    const removed = removeImage?.(library)
    change(library)
    if (removed) await tx.objectStore('images').delete(removed)
    if (image) await tx.objectStore('images').put(image.blob, image.id)
    await tx.objectStore('library').put(library, 'main')
    await tx.done
    return library
  } catch (error) {
    try { tx.abort() } catch { /* The transaction may already have aborted. */ }
    await tx.done.catch(() => {})
    throw error
  }
}
export async function savePiece(piece: Piece, image?: Blob, remove = false) {
  validatePiece(piece)
  const imageId = image ? crypto.randomUUID() : remove ? undefined : piece.imageId
  return mutate(library => {
    const stored = { ...piece, name: piece.name.trim(), imageId }
    const index = library.pieces.findIndex(item => item.id === piece.id)
    if (index < 0) library.pieces.unshift(stored); else library.pieces[index] = stored
    library.tags = [...new Set([...library.tags, ...piece.tags])]
  }, image && imageId ? { id: imageId, blob: image } : undefined,
  library => image || remove ? library.pieces.find(item => item.id === piece.id)?.imageId : undefined)
}
export function deletePiece(id: string) {
  return mutate(library => {
    library.pieces = library.pieces.filter(piece => piece.id !== id)
    library.outfits = library.outfits.map(outfit => {
      const pieceIds = outfit.pieceIds.filter(pieceId => pieceId !== id)
      return { ...outfit, pieceIds, ...(outfit.composition ? { composition: syncComposition(outfit.composition, pieceIds) } : {}) }
    })
  }, undefined, library => library.pieces.find(piece => piece.id === id)?.imageId)
}
export function saveOutfit(outfit: Outfit) {
  return mutate(library => {
    if (!outfit.name.trim() || outfit.name.length > 150 || outfit.notes.length > 5000) throw new Error('Verifica o nome e as notas do outfit.')
    if (!outfit.pieceIds.length || outfit.pieceIds.some(id => !library.pieces.some(piece => piece.id === id))) throw new Error('Seleciona pelo menos uma peça disponível.')
    const pieceIds = [...new Set(outfit.pieceIds)]
    const stored = { ...outfit, name: outfit.name.trim(), pieceIds, ...(outfit.composition === undefined ? {} : { composition: validateComposition(outfit.composition, pieceIds) }) }
    const index = library.outfits.findIndex(item => item.id === outfit.id)
    if (index < 0) library.outfits.unshift(stored); else library.outfits[index] = stored
    library.tags = [...new Set([...library.tags, ...outfit.tags])]
  })
}
export function deleteOutfit(id: string) { return mutate(library => { library.outfits = library.outfits.filter(item => item.id !== id) }) }
export function changeTag(oldName: string, newName: string) {
  const trimmed = newName.trim()
  if (trimmed.length > 60) return Promise.reject(new Error('A etiqueta pode ter até 60 caracteres.'))
  return mutate(library => {
    const update = (tags: string[]) => [...new Set(tags.flatMap(tag => tag === oldName ? trimmed ? [trimmed] : [] : [tag]))]
    library.tags = update(oldName ? library.tags : [...library.tags, trimmed]).filter(Boolean)
    library.pieces = library.pieces.map(piece => ({ ...piece, tags: update(piece.tags) }))
    library.outfits = library.outfits.map(outfit => ({ ...outfit, tags: update(outfit.tags) }))
  })
}
export async function replaceLibrary(library: Library, images: Map<string, Blob>) {
  const db = await database()
  const tx = db.transaction(['library', 'images'], 'readwrite')
  try {
    await tx.objectStore('images').clear()
    for (const [id, blob] of images) await tx.objectStore('images').put(blob, id)
    await tx.objectStore('library').put(library, 'main')
    await tx.done
  } catch (error) {
    try { tx.abort() } catch { /* Preserve the original transaction error. */ }
    await tx.done.catch(() => {})
    throw error
  }
  return library
}
export async function snapshot() {
  const tx = (await database()).transaction(['library', 'images'], 'readonly')
  const [library, keys, blobs] = await Promise.all([tx.objectStore('library').get('main'), tx.objectStore('images').getAllKeys(), tx.objectStore('images').getAll()])
  await tx.done
  return { library: library || emptyLibrary(), images: new Map(keys.map((key, i) => [key, blobs[i]])) }
}
