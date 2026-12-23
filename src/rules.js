// Exam presets. Add one only after reading the official notice yourself:
// sizes on other websites are often out of date or disagree with each other.
//
// {
//   id: 'example-2027',           also the page address: /exams/example-2027/
//   name: 'Example Exam 2027',
//   source: 'https://...',        official page or PDF with the rules
//   checked: '2026-12-23',        the day you last read it
//   closes: '2027-01-31',         last day to apply
//   closesAt: '17:00',            optional closing time in India, if the notice gives one
//   closesNote: 'A late fee...', optional, shown next to the last day
//   livePhoto: true,              the form also takes a photo with the camera
//   files: { photo: { minKB: 20, maxKB: 50, ... , note: 'a rule this tool cannot check' } },
// }
//
// Leave out any limit that the notice doesn't mention.
// minAspect and maxAspect limit the shape: width divided by height.
// sizePreferred: true means the notice calls the pixel size "preferred", not required.

export const KINDS = {
  photo: 'Photo',
  signature: 'Signature',
  thumb: 'Thumb impression',
  declaration: 'Handwritten declaration',
}

const preferred = (width, height) => ({ minWidth: width, maxWidth: width, minHeight: height, maxHeight: height, sizePreferred: true })

// The notices below, all on ibpsreg.ibps.in, give the same limits. Check each new one before using this.
const IBPS_FILES = {
  photo: { minKB: 20, maxKB: 50, ...preferred(200, 230), note: 'Use a recent colour photo with a light, preferably white, background.' },
  signature: { minKB: 10, maxKB: 20, ...preferred(140, 60), note: 'Sign in black ink on white paper, not in capital letters.' },
  thumb: { minKB: 20, maxKB: 50, ...preferred(240, 240), note: 'Use black or blue ink on white paper.' },
  declaration: { minKB: 50, maxKB: 100, ...preferred(800, 400), note: 'Write it by hand in black ink on white paper, not in capital letters.' },
}

export const EXAMS = [
  {
    id: 'cuet-pg-2027',
    name: 'CUET PG 2027',
    source: 'https://nta.gov.in/cms/uploads/Information_Bulletion_of_CUET_PG_2027_e9d18801d9.pdf',
    checked: '2026-12-23',
    closes: '2027-01-15',
    closesAt: '23:50',
    closesNote: 'Applying after 11 January costs a Rs. 500 late fee.',
    livePhoto: true,
    files: {
      photo: { minKB: 10, maxKB: 200, note: 'Use a recent colour photo on a white background, with 80% face, ears visible and no mask.' },
      // The 4 to 30 KB limit in the bulletin's sample form is for a scribe's signature.
      signature: { minKB: 10, maxKB: 50, note: 'It must be clearly legible.' },
    },
  },
  {
    id: 'nabard-grade-a-2026',
    name: 'NABARD Assistant Manager Grade A 2026',
    source: 'https://ibpsreg.ibps.in/nabrdamdec26/',
    checked: '2026-12-23',
    closes: '2027-01-11',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'national-seeds-corporation-2026',
    name: 'National Seeds Corporation (NSC) 2026',
    source: 'https://ibpsreg.ibps.in/nseclnove26/',
    checked: '2026-12-23',
    closes: '2027-01-08',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'rcf-operator-trainee-2026',
    name: 'RCF Operator (Chemical) Trainee 2026',
    source: 'https://ibpsreg.ibps.in/rcflocedec26/',
    checked: '2026-12-23',
    closes: '2027-01-06',
    closesAt: '17:00',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'rcf-various-posts-2026',
    name: 'RCF Various Posts, December 2026',
    source: 'https://ibpsreg.ibps.in/rcflvapdec26/',
    checked: '2026-12-23',
    closes: '2027-01-02',
    closesAt: '17:00',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'bank-of-maharashtra-generalist-officer-2026',
    name: 'Bank of Maharashtra Generalist Officer 2026',
    source: 'https://ibpsreg.ibps.in/bomgeooct26/',
    checked: '2026-12-23',
    closes: '2026-12-31',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'sainik-sahakari-bank-junior-officer-2026',
    name: 'Col RD Nikam Sainik Sahakari Bank Junior Officer 2026',
    source: 'https://ibpsreg.ibps.in/crnssbloct26/',
    checked: '2026-12-23',
    closes: '2026-12-31',
    closesAt: '17:00',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'sbi-rajbhasha-adhikari-2026',
    name: 'SBI Rajbhasha Adhikari (SCO) 2026',
    source: 'https://ibpsreg.ibps.in/sbirajmoct26/',
    checked: '2026-12-23',
    closes: '2026-12-30',
    closesNote: 'That date is on the registration page, but its PDF notice says 20 December, so check before you rely on it.',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'cmat-2027',
    name: 'CMAT 2027',
    source: 'https://cdnbbsr.s3waas.gov.in/s3a381c2c35c9157f6b67fd07d5a200ae1/uploads/2026/11/202611251159357847.pdf',
    checked: '2026-12-23',
    closes: '2026-12-28', // extended by the notice of 20 December 2026
    closesNote: 'Applying after 23 December costs a Rs. 500 late fee.',
    livePhoto: true,
    files: {
      photo: { minKB: 10, maxKB: 200, note: 'Use a recent colour photo on a white background, with 80% face, ears visible and no mask.' },
      signature: { minKB: 10, maxKB: 50, note: 'It must be clearly legible.' },
    },
  },
  {
    id: 'ippb-cyber-security-expert-2026',
    name: 'India Post Payments Bank Cyber Security Expert 2026',
    source: 'https://ibpsreg.ibps.in/ippbcsenov26/',
    checked: '2026-12-23',
    closes: '2026-12-25',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'rbi-grade-a-general-2026',
    name: 'RBI Officers Grade A (General) 2026',
    source: 'https://ibpsreg.ibps.in/rbiocsgaug26/',
    checked: '2026-12-23',
    closes: '2026-12-24',
    closesAt: '18:00',
    livePhoto: true,
    files: IBPS_FILES,
  },
  {
    id: 'gate-2027',
    name: 'GATE 2027',
    source: 'https://gate2027.iitm.ac.in/photograph_and_signature',
    checked: '2026-12-23',
    closes: '2026-10-16',
    files: {
      photo: { minKB: 5, maxKB: 600, minWidth: 200, maxWidth: 530, minHeight: 260, maxHeight: 690, minAspect: 0.66, maxAspect: 0.89, note: 'Crop so the face covers 60-70% of the picture.' },
      signature: { minKB: 3, maxKB: 300, minWidth: 250, maxWidth: 580, minHeight: 80, maxHeight: 180, minAspect: 2.75, maxAspect: 3.75, note: 'Crop so the signature covers 70-80% of the picture.' },
    },
  },
]

// Closing dates and times are in India time, wherever the visitor is.
export function isClosed(exam, now = new Date()) {
  return now.getTime() >= Date.parse(`${exam.closes}T${exam.closesAt ?? '24:00'}:00+05:30`)
}

// 0 means today is the last day.
export function daysLeft(exam, now = new Date()) {
  const today = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  return Math.round((Date.parse(exam.closes) - Date.parse(today)) / 86_400_000)
}

export function formatTime(time) {
  const [hour, minute] = time.split(':').map(Number)
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

// Such as "24 December 2026, 6:00 PM"
export const formatClosing = (exam) => formatDate(exam.closes) + (exam.closesAt ? `, ${formatTime(exam.closesAt)}` : '')

export function formatDate(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
