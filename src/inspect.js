// Reads the real format from the first bytes, because the file name can be wrong.
export function detectFormat(bytes) {
  const text = (start, end) => String.fromCharCode(...bytes.subarray(start, end))
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'JPG'
  if (bytes[0] === 0x89 && text(1, 4) === 'PNG') return 'PNG'
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'WebP'
  if (text(0, 3) === 'GIF') return 'GIF'
  if (text(0, 2) === 'BM') return 'BMP'
  if (text(0, 4) === '%PDF') return 'PDF'
  if (text(4, 8) === 'ftyp') {
    const brand = text(8, 12)
    if (brand.startsWith('avi')) return 'AVIF'
    if (/^(hei|hev|mif1|msf1)/.test(brand)) return 'HEIC'
  }
  return null
}

export function formatFromName(name) {
  const ext = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1]
  return ext === 'jpg' || ext === 'jpeg' ? 'JPG' : (ext?.toUpperCase() ?? null)
}

// Browser only. Returns the decoded image plus everything checkFile needs.
export async function inspectFile(file) {
  const format = detectFormat(new Uint8Array(await file.slice(0, 16).arrayBuffer()))
  if (!format) throw new Error('This doesn\'t look like an image. Choose a JPG or PNG file.')
  if (format === 'PDF') throw new Error('This is a PDF. Take a screenshot or photo of the page and use that instead.')

  let image
  try {
    // from-image applies the rotation that phones store inside the file.
    image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    if (format === 'HEIC') {
      throw new Error('This is an iPhone HEIC photo, which this browser can\'t open. Take a screenshot of it, or set the camera to "Most Compatible" and take it again.')
    }
    throw new Error(`This ${format} file is damaged or can't be opened. Try exporting it again.`)
  }
  return {
    image,
    info: { format, claimedFormat: formatFromName(file.name), bytes: file.size, width: image.width, height: image.height },
  }
}
