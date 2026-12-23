// Adds the exam list to the home page and creates one page per exam,
// with the rules as plain HTML so search engines and people without JavaScript can read them.
import { between } from './src/check.js'
import { EXAMS, KINDS, formatClosing, formatDate } from './src/rules.js'

// Link previews, the sitemap and canonical links need full addresses. Change this if the site moves.
const SITE = 'https://form-photo-checker.vercel.app'
const pageUrl = (exam) => (exam ? `${SITE}/exams/${exam.id}/` : `${SITE}/`)

const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function pixels(rule) {
  if (!rule.minWidth && !rule.maxWidth) return 'Not stated'
  const size = rule.minWidth === rule.maxWidth
    ? `${rule.minWidth} × ${rule.minHeight}`
    : `${rule.minWidth} × ${rule.minHeight} to ${rule.maxWidth} × ${rule.maxHeight}`
  return size + (rule.sizePreferred ? ' (preferred)' : '')
}

function examContent(exam) {
  const rows = Object.entries(exam.files).map(([kind, rule]) =>
    `<tr><th scope="row">${KINDS[kind]}</th><td>${between(rule.minKB, rule.maxKB, 'KB')}</td><td>${pixels(rule)}</td></tr>`)
  const notes = Object.entries(exam.files).filter(([, rule]) => rule.note).map(([kind, rule]) => `<li><strong>${KINDS[kind]}:</strong> ${escape(rule.note)}</li>`)
  return `<h2>${escape(exam.name)}: photo and signature size</h2>
<div class="scroll"><table><thead><tr><th>File (JPG)</th><th>File size</th><th>Width × height in pixels</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<ul>${notes.join('')}</ul>
${exam.livePhoto ? '<p>The form also takes a live photo with your camera. This tool can\'t replace that step.</p>' : ''}
<p>Last day to apply: ${formatClosing(exam)}. ${exam.closesNote ? escape(exam.closesNote) + ' ' : ''}Rules read from the <a href="${escape(exam.source)}" rel="noopener">official source</a> on ${formatDate(exam.checked)}. Dates and rules can change, so check there before you apply.</p>
<p><a href="/">All exams</a></p>`
}

const homeContent = () => `<h2>Exam photo and signature sizes</h2>
<ul class="exams">${EXAMS.map((e) => `<li><a href="/exams/${e.id}/">${escape(e.name)}</a> <span>Last day: ${formatClosing(e)}</span></li>`).join('')}</ul>`

// The card that WhatsApp, Telegram and others show for a shared link.
function previewTags(title, description, exam) {
  const tags = {
    'og:type': 'website',
    'og:site_name': 'Form Photo Checker',
    'og:title': title,
    'og:description': description,
    'og:url': pageUrl(exam),
    'og:image': `${SITE}/preview.png`,
    'og:image:width': 1200,
    'og:image:height': 630,
    'og:image:alt': 'A photo box with its width and height marked, stamped "Fits the rules"',
  }
  return [
    `<link rel="canonical" href="${pageUrl(exam)}" />`,
    ...Object.entries(tags).map(([name, value]) => `<meta property="${name}" content="${escape(value)}" />`),
    '<meta name="twitter:card" content="summary_large_image" />',
  ].join('\n    ')
}

export function sitemap() {
  const urls = [`<url><loc>${pageUrl()}</loc></url>`, ...EXAMS.map((e) => `<url><loc>${pageUrl(e)}</loc><lastmod>${e.checked}</lastmod></url>`)]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

export function renderPage(html, exam) {
  const content = html.replace('<!--page-content-->', () => (exam ? examContent(exam) : homeContent()))
  if (!exam) {
    const description = 'Exam form rejecting your photo or signature? See why and fix the size, free, in your browser.'
    return content.replace('<!--page-meta-->', () => previewTags('Fix the photo your form rejected', description))
  }
  const title = `${exam.name} photo and signature size: check and fix`
  const description = `Photo and signature size in KB and pixels for ${exam.name}. Check your file and fix it in your browser.`
  return content
    .replace('<!--page-meta-->', () => previewTags(title, description, exam))
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, start) => start + escape(description))
}

export function examPages() {
  let building = false
  return {
    name: 'exam-pages',
    enforce: 'post',
    configResolved(config) { building = config.command === 'build' },
    transformIndexHtml(html, ctx) {
      if (building) return html
      const id = ctx.originalUrl?.match(/^\/exams\/([^/?]+)/)?.[1]
      return renderPage(html, EXAMS.find((e) => e.id === id))
    },
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      const html = String(index.source)
      for (const exam of EXAMS) {
        this.emitFile({ type: 'asset', fileName: `exams/${exam.id}/index.html`, source: renderPage(html, exam) })
      }
      index.source = renderPage(html)
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n` })
    },
  }
}
