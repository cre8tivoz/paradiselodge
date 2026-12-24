import { Save } from '../core/save.ts'
import { getEvidence } from '../case/evidence.ts'

// These are scene checkpoints within one chapter. Older Prahran saves
// already stopped at scene4, so they resume at the interview table.
export const interviewURL = '?chapter=3&scene=interview'
export const questions = {
  hammer: [
    'Your prints are on the handle, Victor.',
    'I’d bloody hope so. It’s my hammer.',
    'Rakov identifies the hammer as his.',
  ],
  temple: [
    'Then who hit Crystal with it?',
    'I never hit her. She was already dead when I got there.',
    'Rakov says Crystal was already dead when he arrived.',
  ],
  arrival: [
    'What do you mean, “already dead when you got there”?',
    'It wasn’t me. I was just sent to look for something.',
    'He says someone sent him to look for something.',
  ],
  search: [
    'What?',
    'Her diary. She was keeping notes on someone.',
    'Rakov was looking for Crystal’s diary. He says she was keeping notes on someone.',
  ],
  who: [
    'Who?',
    'The Prime Minister, Detective.',
    'He won’t say who she was writing about.',
  ],
  pressure: [
    'Don’t be a smartarse, mate. We’ve got your prints, a boot print I’m sure is yours, and you’ve just admitted you were at the scene.',
    '',
    'His prints are on the hammer. I reckon the partial boot print on the sill is his. Still to be confirmed.',
  ],
  name: ['Give me a name.', 'Ken Stewart.', 'Rakov names Kenneth Stewart.'],
  blackmail: [
    'The publican at Mahoney’s?',
    'Yeah. Crystal was blackmailing him.',
    'Rakov says Crystal was blackmailing Stewart, the publican at Mahoney’s.',
  ],
  filed: [
    'File Rakov’s statement',
    'Want me to pull the car around, sir?',
    'Statement filed. Follow up at Mahoney’s.',
  ],
} as const

export const prints = ['sill', 'sling', 'needle', 'frame', 'diary'] as const
export type Print = (typeof prints)[number]
export type Topic = keyof typeof questions | Print
export const isPrint = (key: Topic): key is Print =>
  prints.some((t) => t === key)
// Interview prints are close-ups. Keep the wider scene views in the case file.
export function exhibit(key: Topic) {
  const clue = getEvidence(key)
  if (clue && (key === 'sill' || key === 'hammer'))
    return { ...clue, image: '/cid/' + key + '-detail.webp' }
  return clue
}
const sequence: Topic[] = [
  'hammer',
  'temple',
  'arrival',
  'search',
  'who',
  'pressure',
  ...prints,
  'name',
  'blackmail',
  'filed',
]
function available(notes: Topic[]): Topic[] {
  const next = sequence.find((t) => !notes.includes(t))
  if (!next) return []
  return isPrint(next) ? prints.filter((t) => !notes.includes(t)) : [next]
}
const prefix = 'interview.'
export function record(save = new Save()) {
  const source = save.read()
  const active =
    source?.current === 'scene4' &&
    source.completed.includes('scene3') &&
    !source.completed.includes('scene4')
  const notes: Topic[] = []
  if (active)
    for (const id of source.evidence) {
      if (!id.startsWith(prefix)) continue
      const key = id.slice(prefix.length) as Topic
      if (available(notes).includes(key)) notes.push(key)
    }
  function persist(finish: boolean) {
    const now = save.read()
    if (
      !active ||
      now?.current !== 'scene4' ||
      !now.completed.includes('scene3') ||
      now.completed.includes('scene4')
    )
      return
    const evidence = [
      ...new Set([
        ...now.evidence.filter((id) => !id.startsWith(prefix)),
        ...notes.map((t) => prefix + t),
      ]),
    ]
    if (finish) save.completeScene('scene4', evidence)
    else save.write({ ...now, evidence })
  }
  return {
    notes,
    get choices() {
      return available(notes)
    },
    ask(key: Topic) {
      if (!available(notes).includes(key)) return false
      notes.push(key)
      persist(false)
      return true
    },
    finish() {
      if (available(notes).length) return false
      persist(true)
      return true
    },
  }
}
