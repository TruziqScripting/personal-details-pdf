import type { PhotoRecord, ProcessedPhoto } from '../types.ts'

const MAX_EDGE = 2200
const MAX_FILE_BYTES = 20 * 1024 * 1024

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Deze afbeelding kon niet worden gelezen. Gebruik JPG of PNG.'))
    image.src = src
  })
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.92): string {
  return canvas.toDataURL('image/jpeg', quality)
}

export async function readImageFile(file: File): Promise<PhotoRecord> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Dit bestand is groter dan 20 MB. Kies een kleinere foto.')
  }

  const looksLikeImage =
    file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name)
  if (!looksLikeImage) {
    throw new Error('Kies een afbeelding (JPG, PNG of WEBP).')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await loadHtmlImage(objectUrl)
    const sourceWidth = image.naturalWidth
    const sourceHeight = image.naturalHeight
    if (!sourceWidth || !sourceHeight) {
      throw new Error('Deze afbeelding kon niet worden gelezen. Gebruik JPG of PNG.')
    }

    const scale = Math.min(1, MAX_EDGE / Math.max(sourceWidth, sourceHeight))
    const width = Math.max(1, Math.round(sourceWidth * scale))
    const height = Math.max(1, Math.round(sourceHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('De foto kon niet worden voorbereid.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, width, height)

    return {
      sourceDataUrl: canvasToJpeg(canvas),
      width,
      height,
      rotation: 0,
      fileName: file.name,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function chordLength(width: number, height: number, angle: number): number {
  const cosine = Math.abs(Math.cos(angle))
  const sine = Math.abs(Math.sin(angle))
  const horizontal = cosine < 0.001 ? Number.POSITIVE_INFINITY : width / cosine
  const vertical = sine < 0.001 ? Number.POSITIVE_INFINITY : height / sine
  return Math.min(horizontal, vertical)
}

function measureTracked(context: CanvasRenderingContext2D, label: string, size: number) {
  context.font = `500 ${size}px Inter, sans-serif`
  const tracking = size * 0.045
  const widths = [...label].map((char) => context.measureText(char).width)
  const total =
    widths.reduce((sum, value) => sum + value, 0) + tracking * Math.max(0, widths.length - 1)
  return { widths, total, tracking }
}

function drawWatermark(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
) {
  const label = (text.trim() || 'Kopie').replace(/\s+/g, ' ')
  const angle = -Math.PI / 6.2
  const maxWidth = chordLength(width, height, angle) * 0.84

  context.save()
  context.translate(width / 2, height / 2)
  context.rotate(angle)
  context.textBaseline = 'middle'
  context.fillStyle = 'rgba(17, 17, 17, 0.28)'

  let size = Math.round(Math.min(width, height) * 0.055)
  let metrics = measureTracked(context, label, size)
  while (size > 13 && metrics.total > maxWidth) {
    size -= 1
    metrics = measureTracked(context, label, size)
  }

  let x = -metrics.total / 2
  ;[...label].forEach((char, index) => {
    context.fillText(char, x, 0)
    x += metrics.widths[index] + metrics.tracking
  })

  context.restore()
}

export async function renderPhoto(
  photo: PhotoRecord,
  options: { watermark: boolean; watermarkText: string },
): Promise<ProcessedPhoto> {
  await document.fonts.load('600 32px Inter')
  const image = await loadHtmlImage(photo.sourceDataUrl)
  const turn = ((photo.rotation % 360) + 360) % 360
  const swap = turn === 90 || turn === 270
  const width = swap ? photo.height : photo.width
  const height = swap ? photo.width : photo.height

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('De foto kon niet worden voorbereid.')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.translate(width / 2, height / 2)
  context.rotate((turn * Math.PI) / 180)
  context.drawImage(image, -photo.width / 2, -photo.height / 2)
  context.setTransform(1, 0, 0, 1, 0, 0)

  if (options.watermark) {
    drawWatermark(context, width, height, options.watermarkText)
  }

  return {
    dataUrl: canvasToJpeg(canvas, 0.92),
    width,
    height,
  }
}

export function nextRotation(rotation: number): number {
  return (rotation + 90) % 360
}
