const SIZE = 400

/** Crops the middle square and redraws it small. Redrawing also drops the location data phones add to photos. */
export async function squarePhoto(file) {
  const image = await createImageBitmap(file)
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const draw = canvas.getContext('2d')
  draw.fillStyle = '#fff'
  draw.fillRect(0, 0, SIZE, SIZE)
  // Portraits usually have the face in the upper part, so a tall photo is cropped a little above the middle.
  draw.drawImage(image, (image.width - side) / 2, (image.height - side) * 0.35, side, side, 0, 0, SIZE, SIZE)
  image.close()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86))
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' })
}
