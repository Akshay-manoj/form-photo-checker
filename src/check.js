const FIELDS = ['minKB', 'maxKB', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'minAspect', 'maxAspect']

// Drops blank fields, so an empty input means "no limit".
export function cleanRule(input) {
  const rule = Object.fromEntries(FIELDS.filter((f) => typeof input[f] === 'number').map((f) => [f, input[f]]))
  if (input.sizePreferred) rule.sizePreferred = true
  return rule
}

// Returns a message if the limits make no sense, otherwise null.
export function ruleProblem(rule) {
  if (FIELDS.some((f) => f in rule && !(rule[f] > 0))) return 'Limits must be more than 0.'
  for (const [name, min, max] of [['size', 'minKB', 'maxKB'], ['width', 'minWidth', 'maxWidth'], ['height', 'minHeight', 'maxHeight'], ['shape', 'minAspect', 'maxAspect']]) {
    if (rule[min] > rule[max]) return `The minimum ${name} is larger than the maximum.`
  }
  return null
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`
export const between = (min, max, unit) => {
  if (min === max) return `exactly ${min} ${unit}`
  if (min === undefined) return `at most ${max} ${unit}`
  if (max === undefined) return `at least ${min} ${unit}`
  return `${min} to ${max} ${unit}`
}

// info: { format, claimedFormat, bytes, width, height }
// Returns [{ name, status: 'pass' | 'warn' | 'fail', text }]
export function checkFile(info, rule) {
  const results = [checkFormat(info)]

  if (rule.minKB || rule.maxKB) {
    const { bytes } = info
    const need = `Needs ${between(rule.minKB, rule.maxKB, 'KB')}.`
    // Sites count 1 KB as either 1000 or 1024 bytes. Between the two, some will accept and some won't.
    let status = 'pass'
    let text = `${kb(bytes)}. ${need}`
    if (bytes > rule.maxKB * 1024) [status, text] = ['fail', `${kb(bytes)} is too big. ${need}`]
    else if (bytes < rule.minKB * 1000) [status, text] = ['fail', `${kb(bytes)} is too small. ${need}`]
    else if (bytes > rule.maxKB * 1000 || bytes < rule.minKB * 1024) {
      ;[status, text] = ['warn', `${kb(bytes)} is right at the limit, so some sites may reject it. ${need}`]
    }
    results.push({ name: 'File size', status, text })
  }

  for (const [name, value, min, max] of [
    ['Width', info.width, rule.minWidth, rule.maxWidth],
    ['Height', info.height, rule.minHeight, rule.maxHeight],
  ]) {
    if (!min && !max) continue
    const need = `${rule.sizePreferred ? 'Preferred:' : 'Needs'} ${between(min, max, 'px')}.`
    const size = value < min ? 'small' : value > max ? 'large' : ''
    const problem = size && (rule.sizePreferred ? ` is ${size === 'small' ? 'smaller' : 'larger'} than preferred` : ` is too ${size}`)
    results.push({ name, status: !problem ? 'pass' : rule.sizePreferred ? 'warn' : 'fail', text: `${value} px${problem}. ${need}` })
  }

  // Aspect is width divided by height: below 1 is tall, above 1 is wide.
  if (rule.minAspect || rule.maxAspect) {
    const aspect = info.width / info.height
    const problem = aspect < rule.minAspect ? 'Too narrow' : aspect > rule.maxAspect ? 'Too wide' : ''
    const need = `Width must be ${between(rule.minAspect, rule.maxAspect, 'times the height')}.`
    results.push({ name: 'Shape', status: problem ? 'fail' : 'pass', text: `${problem || 'Fits'} (${aspect.toFixed(2)}). ${need}` })
  }
  return results
}

function checkFormat({ format, claimedFormat }) {
  const name = 'Format'
  if (format !== 'JPG') {
    const disguised = claimedFormat === 'JPG' ? ' even though its name ends in .jpg' : ''
    return { name, status: 'fail', text: `This is really a ${format} file${disguised}. Most forms only accept JPG.` }
  }
  if (claimedFormat !== 'JPG') {
    return { name, status: 'warn', text: 'This is a JPG, but its name doesn\'t end in .jpg, so some sites may reject it.' }
  }
  return { name, status: 'pass', text: 'This is a real JPG file.' }
}
