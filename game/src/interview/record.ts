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
    'I never hit her. By the time I saw her, she was already dead.',
    'Rakov says Crystal was dead when he saw her.',
  ],
  sling: [
    'See that end tucked under? Try doing that with one hand.',
    'You pull it tight with your teeth. Then you…',
    'He started to explain how to fasten the tie.',
  ],
  needle: [
    'What was in the syringe?',
    'How would I know? It was empty when I got there.',
    'He says the syringe was empty.',
  ],
  frame: [
    'Someone stood this back up. Was that you?',
    'It fell when I opened the drawer. I put it back. That’s all.',
    'He opened the drawer and stood the photograph up.',
  ],
  staged: [
    'She was killed somewhere else. You made it look like she’d overdosed in 1A.',
    'I did the tie. Put the needle in her arm. I thought you’d see her record and leave it at that.',
    'Rakov admits staging the overdose in Room 1A.',
  ],
  search: [
    'What were you looking for in that drawer?',
    'A little book she wrote in. I went through every bloody drawer in there.',
    'Rakov searched 1A for Crystal’s diary.',
  ],
  diary: [
    'You missed the parlour, Victor.',
    'Jesus. You’ve got it. What did she write about me?',
    'He recognises the diary page recovered downstairs.',
  ],
  swing: [
    'Your hammer. Your prints. You’re wearing someone else’s swing.',
    'If I give you his name, you tell him you got it out of that book.',
    'Rakov wants the source of the name kept from the killer.',
  ],
  name: [
    'Who swung the hammer, Victor?',
    'Kenneth Stewart. The publican at Mahoney’s.',
    'Rakov names Kenneth Stewart, the publican at Mahoney’s, as the man who struck Crystal.',
  ],
} as const
export type Topic = keyof typeof questions
const room: Topic[] = ['sling', 'needle', 'frame']
const sequence: Topic[] = [
  'hammer',
  'temple',
  ...room,
  'staged',
  'search',
  'diary',
  'swing',
  'name',
]
export const exhibit = (key: Topic) => getEvidence(key)
function available(notes: Topic[]): Topic[] {
  const next = sequence.find((t) => !notes.includes(t))
  if (!next) return []
  return room.includes(next) ? room.filter((t) => !notes.includes(t)) : [next]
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
      ...new Set([...now.evidence, ...notes.map((t) => prefix + t)]),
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
