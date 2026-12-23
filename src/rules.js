// Exam presets. Add one only after reading the official notice yourself:
// sizes on other websites are often out of date or disagree with each other.
//
// {
//   id: 'example-2027',
//   name: 'Example Exam 2027',
//   source: 'https://...',        official page or PDF with the rules
//   checked: '2026-12-23',        the day you last read it
//   closed: true,                 applications are over
//   photo: { minKB: 20, maxKB: 50, minWidth: 200, maxWidth: 200, minHeight: 230, maxHeight: 230 },
//   signature: { minKB: 10, maxKB: 20 },
//   notes: { photo: '...', signature: '...' },   rules this tool can't check
// }
//
// minAspect and maxAspect limit the shape: width divided by height.
//
// Leave out any limit that the notice doesn't mention.
export const EXAMS = [
  {
    id: 'gate-2027',
    name: 'GATE 2027',
    source: 'https://gate2027.iitm.ac.in/photograph_and_signature',
    checked: '2026-12-23',
    closed: true,
    photo: { minKB: 5, maxKB: 600, minWidth: 200, maxWidth: 530, minHeight: 260, maxHeight: 690, minAspect: 0.66, maxAspect: 0.89 },
    signature: { minKB: 3, maxKB: 300, minWidth: 250, maxWidth: 580, minHeight: 80, maxHeight: 180, minAspect: 2.75, maxAspect: 3.75 },
    notes: {
      photo: 'Crop so the face covers 60-70% of the picture.',
      signature: 'Crop so the signature covers 70-80% of the picture.',
    },
  },
]
