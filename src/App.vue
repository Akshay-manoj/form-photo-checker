<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { checkFile, cleanRule, ruleProblem } from './check.js'
import { cropRect, drawCrop, fixImage, isEnlarged, outputSize, targetAspect } from './fix.js'
import { inspectFile } from './inspect.js'
import { EXAMS, KINDS, formatDate, isClosed } from './rules.js'

const blank = () => ({ minKB: '', maxKB: '', minWidth: '', maxWidth: '', minHeight: '', maxHeight: '', minAspect: '', maxAspect: '' })
const kind = ref('photo')
const limits = reactive(Object.fromEntries(Object.keys(KINDS).map((k) => [k, blank()])))
// Each exam has its own page, such as /exams/gate-2027/
const idFromUrl = location.pathname.match(/^\/exams\/([^/]+)/)?.[1]
const examId = ref(EXAMS.some((e) => e.id === idFromUrl) ? idFromUrl : '')
const exam = computed(() => EXAMS.find((e) => e.id === examId.value))

const loaded = shallowRef(null) // { image, info, name }
const fixed = shallowRef(null) // { url, name, results, info }
const error = ref('')
const working = ref(false)
const dragOver = ref(false)
const view = reactive({ zoom: 1, x: 0.5, y: 0.5 })
const preview = ref(null)

const kinds = computed(() => (exam.value ? Object.keys(exam.value.files) : Object.keys(KINDS)))
const rule = computed(() => cleanRule(exam.value ? exam.value.files[kind.value] : limits[kind.value]))
const shown = computed(() => (exam.value ? { ...blank(), ...exam.value.files[kind.value] } : limits[kind.value]))
const limitProblem = computed(() => ruleProblem(rule.value))
const results = computed(() => (loaded.value && !limitProblem.value ? checkFile(loaded.value.info, rule.value) : []))
const verdict = computed(() => {
  if (results.value.some((r) => r.status === 'fail')) return 'This file has problems'
  if (results.value.some((r) => r.status === 'warn')) return 'This file might be rejected'
  return 'This file matches the limits above'
})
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
}

function clearFixed() {
  if (fixed.value) URL.revokeObjectURL(fixed.value.url)
  fixed.value = null
}

let latest = 0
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
  const size = outputSize(rect.value, rule.value)
  const shrink = Math.min(1, 640 / Math.max(size.width, size.height))
  drawCrop(preview.value, loaded.value.image, rect.value, {
    width: Math.max(1, Math.round(size.width * shrink)),
    height: Math.max(1, Math.round(size.height * shrink)),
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
  } catch (e) {
    error.value = e.message
  }
  working.value = false
}

onBeforeUnmount(clearFixed)
const icons = { pass: '✓', warn: '!', fail: '✕' }
</script>

<template>
  <main>
    <header>
      <h1>Why was my upload rejected?</h1>
      <p>Check your photo or signature against the form's limits, then fix it. Your file never leaves this device.</p>
    </header>

    <fieldset :disabled="working">
      <legend>1. Choose exam or limits</legend>
      <label class="wide">
        Exam
        <select :value="examId" @change="changeExam">
          <option value="">Enter my own limits</option>
          <option v-for="e in EXAMS" :key="e.id" :value="e.id">{{ e.name }}{{ isClosed(e) ? ' (closed)' : '' }}</option>
        </select>
      </label>
      <p v-if="exam">
        <a :href="exam.source" target="_blank" rel="noopener">Official rules</a>, last checked {{ formatDate(exam.checked) }}.
        {{ isClosed(exam) ? 'Applications closed on' : 'Last day to apply:' }} {{ formatDate(exam.closes) }}.
      </p>
      <p v-if="exam?.livePhoto && kind === 'photo'">This form also takes a live photo with your camera.</p>
      <p v-if="exam?.files[kind].note"><strong>Check yourself:</strong> {{ exam.files[kind].note }}</p>
      <div class="kinds">
        <label v-for="k in kinds" :key="k"><input v-model="kind" type="radio" :value="k" /> {{ KINDS[k] }}</label>
      </div>
      <div v-for="[title, unit, min, max] in [['File size', 'KB', 'minKB', 'maxKB'], ['Width', 'px', 'minWidth', 'maxWidth'], ['Height', 'px', 'minHeight', 'maxHeight']]" :key="title" class="range">
        <span>{{ title }} ({{ unit }})</span>
        <input v-model.number="shown[min]" :readonly="!!exam" type="number" min="1" inputmode="decimal" placeholder="Min" :aria-label="`Minimum ${title.toLowerCase()} in ${unit}`" />
        <span>to</span>
        <input v-model.number="shown[max]" :readonly="!!exam" type="number" min="1" inputmode="decimal" placeholder="Max" :aria-label="`Maximum ${title.toLowerCase()} in ${unit}`" />
      </div>
      <p v-if="!exam" class="hint">Leave a box empty if your form doesn't mention it. For an exact size, enter the same number twice.</p>
      <p v-if="limitProblem" class="error" role="alert">{{ limitProblem }}</p>
    </fieldset>

    <section>
      <h2>2. Add your file</h2>
      <label class="drop" :class="{ over: dragOver }" @dragover.prevent="dragOver = true" @dragleave="dragOver = false" @drop.prevent="drop">
        <input type="file" accept="image/*,.heic,.heif" :disabled="working" @change="pick" />
        <strong>{{ loaded ? loaded.name : 'Choose a file or drop it here' }}</strong>
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div v-if="results.length" aria-live="polite">
        <h3>{{ verdict }}</h3>
        <ul class="results">
          <li v-for="r in results" :key="r.name" :class="r.status">
            <b aria-hidden="true">{{ icons[r.status] }}</b>
            <span><strong>{{ r.name }}:</strong> {{ r.text }}</span>
          </li>
        </ul>
        <p v-if="results.length === 1" class="hint">Only the format was checked. Enter your form's limits above to check the size too.</p>
      </div>
    </section>

    <section v-if="rect">
      <h2>3. Crop and fix</h2>
      <p class="hint">Drag the picture to move it, or select it and use the arrow keys.</p>
      <canvas ref="preview" tabindex="0" role="img" aria-label="Crop preview" @pointerdown="$event.target.setPointerCapture($event.pointerId)" @pointermove="dragPreview" @keydown="keyPreview" />
      <label class="wide">Zoom <input v-model.number="view.zoom" type="range" min="1" max="5" step="0.05" :disabled="working" /></label>
      <p v-if="blurry" class="warning" role="status">
        This part of the picture is too small, so the result may look blurry. {{ view.zoom > 1 ? 'Zoom out, or use' : 'Use' }} a larger original.
      </p>
      <button :disabled="working" @click="fix">{{ working ? 'Fixing…' : 'Fix it' }}</button>

      <div v-if="fixed" class="done" aria-live="polite">
        <h3>{{ fixed.results.every((r) => r.status === 'pass') ? 'Fixed and checked' : 'Still has a problem' }}</h3>
        <img :src="fixed.url" alt="Your fixed file" />
        <ul class="results">
          <li v-for="r in fixed.results" :key="r.name" :class="r.status">
            <b aria-hidden="true">{{ icons[r.status] }}</b>
            <span><strong>{{ r.name }}:</strong> {{ r.text }}</span>
          </li>
        </ul>
        <a class="button" :href="fixed.url" :download="fixed.name">Download {{ fixed.name }}</a>
      </div>
    </section>

    <section>
      <h2>Privacy</h2>
      <p>Your photo is checked and fixed by your own browser. It isn't uploaded, and this site doesn't save it. There are no accounts or trackers.</p>
    </section>

    <footer>
      Not an official exam website. This checks file rules only, not whether your face or signature is clear. Always read your form's official notice.
      <a href="https://github.com/Akshay-manoj/form-photo-checker/issues" target="_blank" rel="noopener">Report a problem or a wrong rule</a>. Don't include your photo: reports are public.
    </footer>
  </main>
</template>
