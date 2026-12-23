const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

function sizeLimits(rule) {
  return {
    minW: rule.minWidth ?? 1,
    maxW: rule.maxWidth ?? Infinity,
    minH: rule.minHeight ?? 1,
    maxH: rule.maxHeight ?? Infinity,
  }
}

// The allowed shape closest to the original image.
export function targetAspect(image, rule) {
  const { minW, maxW, minH, maxH } = sizeLimits(rule)
  // Stay 1% inside the shape limits, because rounding to whole pixels shifts the shape slightly.
  const min = Math.max(minW / maxH, (rule.minAspect ?? 0) * 1.01)
  const max = Math.min(maxW / minH, (rule.maxAspect ?? Infinity) / 1.01)
  return clamp(image.width / image.height, min, max)
}

// The part of the image to keep. x and y run from 0 (left, top) to 1 (right, bottom).
export function cropRect(image, aspect, { zoom = 1, x = 0.5, y = 0.5 } = {}) {
  const width = Math.min(image.width, image.height * aspect) / zoom
  const height = width / aspect
  return { x: (image.width - width) * x, y: (image.height - height) * y, width, height }
}

// Output pixels within the rule. scale < 1 asks for something smaller.
export function outputSize(rect, rule, scale = 1) {
  const { minW, maxW, minH, maxH } = sizeLimits(rule)
  const aspect = rect.width / rect.height
  const width = clamp(rect.width * scale, Math.max(minW, minH * aspect), Math.min(maxW, maxH * aspect))
  return {
    width: clamp(Math.round(width), Math.ceil(minW), Math.floor(maxW)),
    height: clamp(Math.round(width / aspect), Math.ceil(minH), Math.floor(maxH)),
  }
}

// True when the kept part has too few pixels, so the result would be stretched and blurry.
export function isEnlarged(rect, rule) {
  return outputSize(rect, rule).width > rect.width * 1.1
}

// Bytes that satisfy the rule whether a site counts 1 KB as 1000 or 1024 bytes.
export function byteRange({ minKB = 0, maxKB = Infinity }) {
  const strict = { min: Math.ceil(minKB * 1024), max: Math.floor(maxKB * 1000) }
  return strict.min <= strict.max ? strict : { min: Math.ceil(minKB * 1000), max: Math.floor(maxKB * 1024) }
}

const BEST = 0.95
const READABLE = 0.5 // below this, prefer fewer pixels over visible blocks
const WORST = 0.1

// encode(width, height, quality) resolves to JPEG bytes.
// Finds the best-looking version that fits the size limit.
export async function fitToSize(encode, rect, rule) {
  const { min, max } = byteRange(rule)
  const padTo = Math.min(max, Math.ceil(min * 1.02)) // a little above the minimum, not right on it
  let size = outputSize(rect, rule)
  let scale = 1
  let floor = READABLE

  while (true) {
    let best = await encode(size.width, size.height, BEST)
    if (best.length > max) {
      best = await encode(size.width, size.height, floor)
      if (best.length <= max) {
        let low = floor
        let high = BEST
        for (let i = 0; i < 6; i++) {
          const middle = (low + high) / 2
          const attempt = await encode(size.width, size.height, middle)
          if (attempt.length <= max) [low, best] = [middle, attempt]
          else high = middle
        }
      }
    }
    if (best.length <= max) return { ...size, bytes: best.length < min ? padJpeg(best, padTo) : best }

    // Too big even at the lowest quality, so use fewer pixels if the rule allows it.
    scale *= clamp(Math.sqrt(max / best.length) * 0.95, 0.3, 0.9)
    const smaller = outputSize(rect, rule, scale)
    if (smaller.width < size.width || smaller.height < size.height) size = smaller
    else if (floor === READABLE) floor = WORST
    else throw new Error('This image can\'t fit in that file size at the required dimensions. Check the limits.')
  }
}

// Reaches a minimum file size by adding JPEG comment blocks. The picture itself doesn't change.
export function padJpeg(bytes, targetLength) {
  let missing = targetLength - bytes.length
  if (missing <= 0) return bytes
  const blocks = []
  while (missing > 0) {
    // A block is 4 bytes of header plus up to 65533 bytes of comment.
    const total = clamp(missing, 4, 65537)
    const block = new Uint8Array(total).fill(0x20)
    block.set([0xff, 0xfe, (total - 2) >> 8, (total - 2) & 0xff])
    blocks.push(block)
    missing -= total
  }
  // The JFIF header (APP0) has to stay first, so comments go after it.
  const at = bytes[2] === 0xff && bytes[3] === 0xe0 ? 4 + bytes[4] * 256 + bytes[5] : 2
  const parts = [bytes.subarray(0, at), ...blocks, bytes.subarray(at)]
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

// Browser only from here.
export function drawCrop(canvas, image, rect, { width, height }) {
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // JPG has no transparency, and without this it would turn black
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, width, height)
}

export async function fixImage(image, rect, rule, name) {
  const canvas = document.createElement('canvas')
  const encode = async (width, height, quality) => {
    if (canvas.width !== width || canvas.height !== height || !canvas.drawn) {
      drawCrop(canvas, image, rect, { width, height })
      canvas.drawn = true
    }
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob) throw new Error('Your browser could not create the image. Try a smaller photo.')
    return new Uint8Array(await blob.arrayBuffer())
  }
  const { bytes } = await fitToSize(encode, rect, rule)
  return new File([bytes], name, { type: 'image/jpeg' })
}
