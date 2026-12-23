import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkFile, cleanRule, ruleProblem } from './check.js'
import { byteRange, cropRect, fitToSize, isEnlarged, outputSize, padJpeg, targetAspect } from './fix.js'
import { detectFormat, formatFromName } from './inspect.js'
import { renderPage, sitemap } from '../pages.js'
import { EXAMS, KINDS, daysLeft, formatClosing, formatTime, isClosed } from './rules.js'

const good = { format: 'JPG', claimedFormat: 'JPG', bytes: 30_000, width: 200, height: 230 }
const status = (info, rule) => Object.fromEntries(checkFile({ ...good, ...info }, rule).map((r) => [r.name, r.status]))

test('detects the real format', () => {
  const bytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0))
  assert.equal(detectFormat(bytes('\xff\xd8\xff\xe0')), 'JPG')
  assert.equal(detectFormat(bytes('\x89PNG\r\n')), 'PNG')
  assert.equal(detectFormat(bytes('RIFF1234WEBP')), 'WebP')
  assert.equal(detectFormat(bytes('\0\0\0\x18ftypheic')), 'HEIC')
  assert.equal(detectFormat(bytes('hello')), null)
  assert.equal(formatFromName('Me.JPEG'), 'JPG')
  assert.equal(formatFromName('noextension'), null)
})

test('catches a PNG renamed to .jpg', () => {
  const [result] = checkFile({ ...good, format: 'PNG' }, {})
  assert.equal(result.status, 'fail')
  assert.match(result.text, /really a PNG/)
})

test('checks size in both directions, and warns at the edge', () => {
  const rule = { minKB: 20, maxKB: 50 }
  assert.equal(status({}, rule)['File size'], 'pass')
  assert.equal(status({ bytes: 52_000 }, rule)['File size'], 'fail')
  assert.equal(status({ bytes: 50_500 }, rule)['File size'], 'warn')
  assert.equal(status({ bytes: 20_200 }, rule)['File size'], 'warn')
  assert.equal(status({ bytes: 9_000 }, rule)['File size'], 'fail')
  assert.equal(status({ bytes: 9_000 }, { maxKB: 50 })['File size'], 'pass')
})

test('checks dimensions only when the rule has them', () => {
  assert.deepEqual(status({}, {}), { Format: 'pass' })
  assert.equal(status({}, { minWidth: 200, maxWidth: 200 }).Width, 'pass')
  assert.equal(status({}, { maxHeight: 200 }).Height, 'fail')
  assert.equal(status({}, cleanRule({ maxHeight: 200, sizePreferred: true })).Height, 'warn')
})

test('checks the shape', () => {
  const rule = { minAspect: 0.66, maxAspect: 0.89 }
  assert.equal(status({ width: 300, height: 400 }, rule).Shape, 'pass')
  assert.equal(status({ width: 400, height: 400 }, rule).Shape, 'fail')
  assert.equal(status({ width: 200, height: 400 }, rule).Shape, 'fail')
})

test('rejects limits that make no sense', () => {
  assert.deepEqual(cleanRule({ minKB: '', maxKB: 50 }), { maxKB: 50 })
  assert.equal(ruleProblem({ minKB: 20, maxKB: 50 }), null)
  assert.match(ruleProblem({ minKB: 60, maxKB: 50 }), /larger/)
  assert.match(ruleProblem({ maxKB: 0 }), /more than 0/)
})

test('crops to the required shape and stays inside the image', () => {
  const image = { width: 4000, height: 3000 }
  const rule = { minWidth: 200, maxWidth: 200, minHeight: 230, maxHeight: 230 }
  for (const view of [{}, { zoom: 3, x: 0, y: 1 }, { zoom: 2, x: 1, y: 0 }]) {
    const rect = cropRect(image, targetAspect(image, rule), view)
    assert.ok(rect.x >= 0 && rect.y >= 0)
    assert.ok(rect.x + rect.width <= 4000.001 && rect.y + rect.height <= 3000.001)
    assert.deepEqual(outputSize(rect, rule), { width: 200, height: 230 })
  }
  assert.equal(targetAspect(image, {}), 4 / 3)
})

test('notices when a picture has to be enlarged', () => {
  const rule = { minWidth: 200, maxWidth: 200, minHeight: 200, maxHeight: 200 }
  const enlarged = (size, zoom) => isEnlarged(cropRect({ width: size, height: size }, 1, { zoom }), rule)
  assert.equal(enlarged(1000, 1), false)
  assert.equal(enlarged(200, 1), false)
  assert.equal(enlarged(100, 1), true)
  assert.equal(enlarged(400, 4), true)
  assert.equal(isEnlarged(cropRect({ width: 50, height: 50 }, 1), {}), false)
})

// A stand-in for the browser's JPEG encoder: bigger and better images take more bytes.
const fakeEncode = (detail) => async (w, h, q) => {
  const bytes = new Uint8Array(Math.round(600 + w * h * q * detail))
  bytes.set([0xff, 0xd8, 0xff, 0xe0, 0, 16])
  return bytes
}

test('always lands inside the size range', async () => {
  const image = { width: 4000, height: 3000 }
  const cases = [
    [{ minKB: 20, maxKB: 50 }, 0.5],
    [{ minKB: 10, maxKB: 20, minWidth: 140, maxWidth: 140, minHeight: 60, maxHeight: 60 }, 0.1],
    [{ minKB: 4, maxKB: 5, minWidth: 240, maxWidth: 480, minHeight: 320, maxHeight: 640 }, 0.2],
    [{ minKB: 100, maxKB: 300, maxWidth: 100, maxHeight: 100 }, 0.1],
  ]
  for (const [rule, detail] of cases) {
    const result = await fitToSize(fakeEncode(detail), cropRect(image, targetAspect(image, rule)), rule)
    const { min, max } = byteRange(rule)
    assert.ok(result.bytes.length >= min && result.bytes.length <= max, `${result.bytes.length} not in ${min}-${max}`)
    const checks = checkFile({ ...good, bytes: result.bytes.length, width: result.width, height: result.height }, rule)
    assert.ok(checks.every((c) => c.status === 'pass'), JSON.stringify(checks))
  }
})

test('fixes images of any shape for every exam preset', async () => {
  for (const exam of EXAMS) {
    for (const rule of Object.values(exam.files)) {
      for (const [width, height] of [[4000, 3000], [3000, 4000], [1000, 1000], [3001, 401], [97, 53], [401, 3001]]) {
        for (const detail of [0.05, 1.5]) {
          const image = { width, height }
          const result = await fitToSize(fakeEncode(detail), cropRect(image, targetAspect(image, rule)), rule)
          const checks = checkFile({ ...good, bytes: result.bytes.length, width: result.width, height: result.height }, rule)
          assert.ok(checks.every((c) => c.status === 'pass'), `${exam.id} ${width}x${height}: ${JSON.stringify(checks)}`)
        }
      }
    }
  }
})

test('says so when the limits are impossible', async () => {
  const rule = { maxKB: 1, minWidth: 2000, minHeight: 2000 }
  await assert.rejects(fitToSize(fakeEncode(0.5), cropRect({ width: 3000, height: 3000 }, 1), rule), /can't fit/)
})

test('padding reaches the target and keeps the JPEG structure', () => {
  const jpeg = new Uint8Array(100)
  jpeg.set([0xff, 0xd8, 0xff, 0xe0, 0, 16])
  jpeg.set([0xff, 0xdb], 20)
  const padded = padJpeg(jpeg, 200_000)
  assert.ok(padded.length >= 200_000 && padded.length < 200_004)
  let at = 20
  while (padded[at + 1] === 0xfe) at += 2 + padded[at + 2] * 256 + padded[at + 3]
  assert.deepEqual([padded[at], padded[at + 1]], [0xff, 0xdb])
})

test('every exam preset has an official source and valid limits', () => {
  for (const exam of EXAMS) {
    assert.match(exam.source, /^https:\/\//, exam.id)
    assert.match(exam.checked, /^\d{4}-\d{2}-\d{2}$/, exam.id)
    assert.match(exam.closes, /^\d{4}-\d{2}-\d{2}$/, exam.id)
    if (exam.closesAt) assert.match(exam.closesAt, /^([01]\d|2[0-3]):[0-5]\d$/, exam.id)
    assert.match(exam.id, /^[a-z0-9-]+$/)
    for (const [kind, rule] of Object.entries(exam.files)) {
      assert.ok(KINDS[kind], exam.id)
      assert.equal(ruleProblem(cleanRule(rule)), null, exam.id)
    }
  }
  assert.equal(new Set(EXAMS.map((e) => e.id)).size, EXAMS.length)
})

test('closes an exam after its last day in India', () => {
  const exam = { closes: '2027-01-11' }
  assert.equal(daysLeft(exam, new Date('2026-12-23T12:00:00Z')), 19)
  assert.equal(daysLeft(exam, new Date('2027-01-11T18:00:00Z')), 0)
  assert.equal(isClosed(exam, new Date('2027-01-11T18:00:00Z')), false) // 23:30 in India
  assert.equal(isClosed(exam, new Date('2027-01-11T19:00:00Z')), true) // 00:30 the next day
})

test('closes an exam at its closing time in India', () => {
  const exam = { closes: '2026-12-24', closesAt: '18:00' }
  assert.equal(isClosed(exam, new Date('2026-12-24T12:29:00Z')), false) // 17:59 in India
  assert.equal(isClosed(exam, new Date('2026-12-24T12:30:00Z')), true) // 18:00
  assert.equal(formatClosing(exam), '24 December 2026, 6:00 PM')
  assert.deepEqual(['00:05', '12:00', '17:00'].map(formatTime), ['12:05 AM', '12:00 PM', '5:00 PM'])
})

test('exam pages carry their own title and rules', () => {
  const html = '<title>Home</title><meta name="description" content="x" /><!--page-meta--><!--page-content-->'
  const page = renderPage(html, EXAMS.find((e) => e.id === 'nabard-grade-a-2026'))
  assert.match(page, /<title>NABARD.*photo and signature size/)
  assert.match(page, /20 to 50 KB<\/td><td>200 × 230 \(preferred\)/)
  assert.match(page, /11 January 2027/)
  assert.match(page, /rel="canonical" href="https:[^"]*\/exams\/nabard-grade-a-2026\/"/)
  assert.match(page, /og:title" content="NABARD/)
  assert.match(renderPage(html), /og:image" content="https:[^"]*\/preview\.png"/)
  for (const exam of EXAMS) {
    assert.ok(renderPage(html).includes(`/exams/${exam.id}/`))
    assert.ok(sitemap().includes(`/exams/${exam.id}/</loc>`))
  }
})
