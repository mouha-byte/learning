// Recadre la photo en carré et la réduit (~10 Ko) : elle est enregistrée dans le profil, sans stockage de fichiers
export async function toAvatar(file, size = 192) {
  const img = await createImageBitmap(file).catch(() => {
    throw new Error('Image non reconnue. Choisissez une photo JPG ou PNG.')
  })
  const side = Math.min(img.width, img.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
  img.close()
  return canvas.toDataURL('image/jpeg', 0.82)
}
