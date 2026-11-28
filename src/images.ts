export const MAX_IMAGE_SIZE = 15 * 1024 * 1024
export const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
export async function optimizeImage(file: Blob): Promise<Blob> {
  if (!imageTypes.includes(file.type)) throw new Error('Usa uma imagem JPG, PNG ou WebP.')
  if (!file.size || file.size > MAX_IMAGE_SIZE) throw new Error('A fotografia deve ter até 15 MiB.')
  let bitmap: ImageBitmap
  try { bitmap = await createImageBitmap(file) } catch { throw new Error('Não foi possível ler esta imagem. Escolhe outro ficheiro.') }
  try {
    if (bitmap.width * bitmap.height > 80_000_000) throw new Error('A resolução da imagem é demasiado grande.')
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Este browser não permite preparar a imagem.')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Não foi possível preparar a fotografia.')), 'image/webp', 0.84))
  } finally { bitmap.close() }
}
