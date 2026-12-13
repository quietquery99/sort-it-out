// Redraw locally so camera metadata (including GPS) never leaves the device.
export async function preparePhoto(file) {
  if (!file.type.startsWith('image/') || file.type.includes('svg') || file.size > 16 * 1024 * 1024) {
    throw new Error('Choose a photo under 16 MB.')
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 768 / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const photo = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8))
    if (!photo || photo.size > 600000) throw new Error('Image too large')
    return photo
  } finally { URL.revokeObjectURL(url) }
}
