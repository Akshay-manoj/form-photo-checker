<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { between, checkFile, cleanRule, ruleProblem } from './check.js'
import { cropRect, drawCrop, fixImage, isEnlarged, targetAspect } from './fix.js'
import { inspectFile } from './inspect.js'
import { EXAMS, KINDS, daysLeft, formatClosing, formatDate, formatTime, isClosed } from './rules.js'

const blank = () => ({ minKB: '', maxKB: '', minWidth: '', maxWidth: '', minHeight: '', maxHeight: '', minAspect: '', maxAspect: '' })
const kind = ref('photo')
const limits = reactive(Object.fromEntries(Object.keys(KINDS).map((k) => [k, blank()])))
// Each exam has its own page, such as /exams/gate-2027/
const idFromUrl = location.pathname.match(/^\/exams\/([^/]+)/)?.[1]
// '' means nothing chosen yet, 'custom' means the visitor types the limits.
const examId = ref(EXAMS.some((e) => e.id === idFromUrl) ? idFromUrl : '')
const openExams = EXAMS.filter((e) => !isClosed(e)).sort((a, b) => a.closes.localeCompare(b.closes))
const closedExams = EXAMS.filter((e) => isClosed(e))
const exam = computed(() => EXAMS.find((e) => e.id === examId.value))

const loaded = shallowRef(null) // { image, info, name }
const fixed = shallowRef(null) // { url, name, results, info }
const error = ref('')
const working = ref(false)
const dragOver = ref(false)
const view = reactive({ zoom: 1, x: 0.5, y: 0.5 })
const preview = ref(null)
let latest = 0
const donePanel = ref(null)
const ready = reactive(new Set()) // kinds already fixed for this exam

const kinds = computed(() => (exam.value ? Object.keys(exam.value.files) : Object.keys(KINDS)))
const rule = computed(() => cleanRule(exam.value ? exam.value.files[kind.value] : limits[kind.value]))
const limitProblem = computed(() => ruleProblem(rule.value))
const results = computed(() => (loaded.value && !limitProblem.value ? checkFile(loaded.value.info, rule.value) : []))
const label = computed(() => KINDS[kind.value].toLowerCase())
const problems = computed(() => results.value.filter((r) => r.status !== 'pass').length)
const verdict = computed(() => {
  if (!examId.value) return problems.value ? 'Wrong kind of file' : 'Now choose your exam'
  if (!problems.value) return `Your ${label.value} already fits`
  return problems.value === 1 ? '1 thing to fix' : `${problems.value} things to fix`
})
const fits = computed(() => fixed.value?.results.every((r) => r.status === 'pass'))
const nextKind = computed(() => exam.value && kinds.value.find((k) => !ready.has(k)))

// Measurements for the edges of the photo box, and its shape before a file is added.
const SHAPES = { photo: 35 / 45, signature: 7 / 3, thumb: 1, declaration: 2 }
const span = (min, max) => (!min && !max ? '' : between(min, max, 'px').replace('exactly ', ''))
const boxWidth = computed(() => span(rule.value.minWidth, rule.value.maxWidth))
const boxHeight = computed(() => span(rule.value.minHeight, rule.value.maxHeight))
const boxShape = computed(() => {
  if (rect.value) return rect.value.width / rect.value.height
  const shape = limitProblem.value ? SHAPES[kind.value] : targetAspect({ width: SHAPES[kind.value], height: 1 }, rule.value)
  return Math.min(4, Math.max(0.4, shape))
})
const deadline = computed(() => {
  const days = daysLeft(exam.value)
  if (isClosed(exam.value)) return `Applications closed on ${formatClosing(exam.value)}`
  if (days === 0) return exam.value.closesAt ? `Applications close today at ${formatTime(exam.value.closesAt)} India time` : 'Today is the last day to apply'
  return `Apply by ${formatClosing(exam.value)}, ${days === 1 ? '1 day' : `${days} days`} left`
})
const shareLink = computed(() => {
  const page = `${location.origin}${exam.value ? `/exams/${exam.value.id}/` : '/'}`
  const form = exam.value ? `${exam.value.name} form` : 'Exam form'
  return `https://wa.me/?text=${encodeURIComponent(`${form} rejecting your photo or signature? This free tool checks and fixes the size: ${page}`)}`
})
const fileSize = (bytes) => (bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
const rect = computed(() => {
  if (!loaded.value || limitProblem.value) return null
  return cropRect(loaded.value.image, targetAspect(loaded.value.image, rule.value), view)
})
const blurry = computed(() => rect.value !== null && isEnlarged(rect.value, rule.value))

function changeExam(event) {
  // Not every exam asks for every file, so change both together.
  const next = EXAMS.find((e) => e.id === event.target.value)
  if (next && !next.files[kind.value]) kind.value = 'photo'
  examId.value = event.target.value
  ready.clear()
  // An exam page has that exam's rules below the tool. Don't show them for a different exam.
  if (idFromUrl) document.querySelector('.rules').hidden = examId.value !== idFromUrl
}

// A photo is no use as a signature, so start again when the kind of file changes.
watch(kind, () => {
  latest++
  loaded.value?.image.close()
  loaded.value = null
  error.value = ''
})

function goToNext() {
  kind.value = nextKind.value
  document.querySelector('.box').scrollIntoView({ block: 'center' })
}

function clearFixed() {
  if (fixed.value) URL.revokeObjectURL(fixed.value.url)
  fixed.value = null
}

async function load(file) {
  if (!file) return
  const turn = ++latest
  error.value = ''
  try {
    const { image, info } = await inspectFile(file)
    if (turn !== latest) return image.close() // a newer file was chosen meanwhile
    loaded.value?.image.close()
    loaded.value = { image, info, name: file.name }
    Object.assign(view, { zoom: 1, x: 0.5, y: 0.5 })
  } catch (e) {
    if (turn !== latest) return
    loaded.value?.image.close()
    loaded.value = null
    error.value = e.message
  }
}

function pick(event) {
  load(event.target.files[0])
  event.target.value = '' // lets the same file be chosen again
}

function drop(event) {
  dragOver.value = false
  load(event.dataTransfer.files[0])
}

// Any change makes the old result out of date.
watch([rule, rect], async () => {
  clearFixed()
  await nextTick()
  if (!rect.value || !preview.value) return
  // Same shape as the result, but drawn larger so it is easy to position.
  const scale = 800 / Math.max(rect.value.width, rect.value.height)
  drawCrop(preview.value, loaded.value.image, rect.value, {
    width: Math.max(1, Math.round(rect.value.width * scale)),
    height: Math.max(1, Math.round(rect.value.height * scale)),
  })
})

function pan(dx, dy) {
  const { image } = loaded.value
  const clamp = (n) => Math.min(1, Math.max(0, n))
  const spareX = image.width - rect.value.width
  const spareY = image.height - rect.value.height
  if (spareX > 0.5) view.x = clamp(view.x - (dx * rect.value.width) / spareX)
  if (spareY > 0.5) view.y = clamp(view.y - (dy * rect.value.height) / spareY)
}

function dragPreview(event) {
  if (!event.buttons || working.value) return
  pan(event.movementX / preview.value.clientWidth, event.movementY / preview.value.clientHeight)
}

function keyPreview(event) {
  const step = { ArrowLeft: [0.03, 0], ArrowRight: [-0.03, 0], ArrowUp: [0, 0.03], ArrowDown: [0, -0.03] }[event.key]
  if (!step || working.value) return
  event.preventDefault()
  pan(...step)
}

async function fix() {
  working.value = true
  error.value = ''
  clearFixed()
  try {
    const file = await fixImage(loaded.value.image, rect.value, rule.value, `${kind.value}.jpg`)
    // Check the new file the same way as the original, rather than assuming it worked.
    const { image, info } = await inspectFile(file)
    image.close()
    fixed.value = { url: URL.createObjectURL(file), name: file.name, info, results: checkFile(info, rule.value) }
    if (fits.value) ready.add(kind.value)
  } catch (e) {
    error.value = e.message
  }
  working.value = false
  await nextTick()
  donePanel.value?.scrollIntoView({ block: 'nearest' })
}

onBeforeUnmount(clearFixed)
const icons = { pass: '✓', warn: '!', fail: '✕' }
</script>

<template>
  <main>
    <header>
      <a class="brand" href="/">Form Photo Checker</a>
      <h1>Fix the photo your form rejected</h1>
      <p>Choose your exam, add your file, and download a copy that fits the rules.</p>
    </header>

    <div class="sheet">
      <fieldset class="choose" :disabled="working">
        <legend class="hidden">What you need</legend>
        <label class="exam">
          <span>Your exam</span>
          <select :value="examId" @change="changeExam">
            <option value="" disabled>Choose your exam</option>
            <optgroup label="Open now">
              <option v-for="e in openExams" :key="e.id" :value="e.id">{{ e.name }}</option>
            </optgroup>
            <optgroup v-if="closedExams.length" label="Closed">
              <option v-for="e in closedExams" :key="e.id" :value="e.id">{{ e.name }}</option>
            </optgroup>
            <optgroup label="Something else">
              <option value="custom">Not listed: I'll enter the limits</option>
            </optgroup>
          </select>
        </label>
        <p v-if="exam" class="deadline">{{ deadline }}<template v-if="exam.closesNote && !isClosed(exam)">. {{ exam.closesNote }}</template></p>

        <div class="kinds" role="radiogroup" aria-label="File to check">
          <label v-for="k in kinds" :key="k">
            <input v-model="kind" type="radio" :value="k" />
            <span>{{ KINDS[k] }}<template v-if="ready.has(k)"> <b class="tick" aria-hidden="true">✓</b><span class="hidden"> (ready)</span></template></span>
          </label>
        </div>

        <div v-if="examId === 'custom'" class="limits">
          <div v-for="[title, unit, min, max] in [['File size', 'KB', 'minKB', 'maxKB'], ['Width', 'px', 'minWidth', 'maxWidth'], ['Height', 'px', 'minHeight', 'maxHeight']]" :key="title" class="range">
            <span>{{ title }} ({{ unit }})</span>
            <input v-model.number="limits[kind][min]" type="number" min="1" inputmode="decimal" placeholder="Min" :aria-label="`Minimum ${title.toLowerCase()} in ${unit}`" />
            <span>to</span>
            <input v-model.number="limits[kind][max]" type="number" min="1" inputmode="decimal" placeholder="Max" :aria-label="`Maximum ${title.toLowerCase()} in ${unit}`" />
          </div>
          <p class="hint">Leave a box empty if your form doesn't mention it. For an exact size, enter the same number twice.</p>
          <p v-if="limitProblem" class="error" role="alert">{{ limitProblem }}</p>
        </div>
      </fieldset>

      <section class="studio" aria-label="Your file">
        <div class="box" :class="{ over: dragOver, wide: boxShape > 1.5 }" :style="{ '--shape': boxShape }" @dragover.prevent="dragOver = true" @dragleave="dragOver = false" @drop.prevent="drop">
          <span v-if="boxWidth" class="measure across">{{ boxWidth }}</span>
          <span v-if="boxHeight" class="measure down">{{ boxHeight }}</span>
          <canvas v-if="rect" ref="preview" tabindex="0" role="img" :aria-label="`Your ${label}. Use the arrow keys to move the crop.`" @pointerdown="$event.target.setPointerCapture($event.pointerId)" @pointermove="dragPreview" @keydown="keyPreview" />
          <label v-else class="add">
            <input type="file" accept="image/*,.heic,.heif" @change="pick" />
            <svg viewBox="0 0 100 60" aria-hidden="true">
              <g v-if="kind === 'photo'"><circle cx="50" cy="20" r="13" /><path d="M22 60c0-16 12-23 28-23s28 7 28 23" /></g>
              <path v-else-if="kind === 'signature'" d="M8 42c10-34 22-34 18-8-2 14 8 4 12-4s8-4 6 4 8 4 12-2 8-2 8 2 8 2 28-8" />
              <path v-else-if="kind === 'thumb'" d="M34 54c-6-16-6-46 16-46s22 26 17 47M41 57c-6-20-6-40 9-40s14 20 9 41M49 58c-4-14-5-30 1-30s4 16 1 31" />
              <path v-else d="M8 12h78M8 26h84M8 40h72M8 54h40" />
            </svg>
            <strong>Add {{ label }}</strong>
          </label>
        </div>

        <template v-if="rect">
          <label class="zoom"><span>Zoom</span><input v-model.number="view.zoom" type="range" min="1" max="5" step="0.05" :disabled="working" /></label>
          <p class="hint">Drag the picture to move it.</p>
          <label class="change">
            <input type="file" accept="image/*,.heic,.heif" :disabled="working" @change="pick" />
            Choose another file
          </label>
        </template>
        <p v-else class="hint">It stays on your device. Nothing is uploaded.</p>
      </section>

      <section class="outcome" aria-label="Result">
        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <div v-if="fixed" ref="donePanel" class="done" aria-live="polite">
          <div class="summary">
            <img :src="fixed.url" :alt="`Your fixed ${label}`" />
            <p v-if="fits" class="stamp">Fits the rules</p>
            <h2 v-else>Still has a problem</h2>
          </div>
          <p>Was {{ fileSize(loaded.info.bytes) }}, now {{ fileSize(fixed.info.bytes) }}.</p>
          <ul class="results">
            <li v-for="r in fixed.results" :key="r.name" :class="r.status">
              <b aria-hidden="true">{{ icons[r.status] }}</b>
              <span><strong>{{ r.name }}:</strong> {{ r.text }}</span>
            </li>
          </ul>
          <a class="button" :href="fixed.url" :download="fixed.name">Download {{ fixed.name }}</a>
          <button v-if="fits && nextKind" class="quiet" @click="goToNext">Next: {{ KINDS[nextKind].toLowerCase() }}</button>
          <p v-else-if="fits && exam">You've fixed every file we list for this form.</p>
          <a v-if="fits" class="button quiet" :href="shareLink" target="_blank" rel="noopener">Share this tool on WhatsApp</a>
        </div>

        <div v-else-if="results.length" aria-live="polite">
          <h2>{{ verdict }}</h2>
          <ul class="results">
            <li v-for="r in results" :key="r.name" :class="r.status">
              <b aria-hidden="true">{{ icons[r.status] }}</b>
              <span><strong>{{ r.name }}:</strong> {{ r.text }}</span>
            </li>
          </ul>
          <p v-if="!examId" class="hint">Only the format was checked. The size limits depend on your exam.</p>
          <p v-else-if="results.length === 1" class="hint">Only the format was checked. Enter your form's limits to check the size too.</p>
          <p v-if="blurry" class="warning" role="status">
            This part of the picture is too small, so the result may look blurry. {{ view.zoom > 1 ? 'Zoom out, or use' : 'Use' }} a larger original.
          </p>
          <button v-if="examId" class="fix" :disabled="working" @click="fix">{{ working ? 'Fixing…' : problems ? `Fix ${label}` : 'Save a cropped copy' }}</button>
        </div>

        <div v-if="exam" class="advice">
          <p><strong>What we can't check:</strong> {{ exam.files[kind].note }}</p>
          <p v-if="exam.livePhoto && kind === 'photo'">This form also takes a live photo with your camera, so be ready for that step.</p>
          <p><a :href="exam.source" target="_blank" rel="noopener">Read the official rules</a>. We last checked them on {{ formatDate(exam.checked) }}.</p>
        </div>
      </section>
    </div>
  </main>
</template>
