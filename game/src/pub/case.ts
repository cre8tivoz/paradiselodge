import { Save, type SaveData } from '../core/save.ts'

export const exhibits = {
  diary: [
    'Crystal’s diary',
    'Crystal’s diary puts her here Tuesday. Did she stay after Mark left?',
    'She stopped for another drink. What of it?',
    'Stewart confirms Crystal stayed for another drink after Mark left.',
  ],
  lighter: [
    'The lighter',
    'How did a Mahoney’s lighter end up in Crystal’s room?',
    'Used to give ’em out by the box. You want one?',
    'Stewart says the pub gave the lighters away.',
  ],
  rakov: [
    'Rakov’s statement',
    'Rakov says Crystal was blackmailing you. Was she?',
    'He’d sell his own mother to get out of a cell.',
    'Stewart knows Victor Rakov.',
  ],
} as const
export type Exhibit = keyof typeof exhibits
export const leads = Object.keys(exhibits) as Exhibit[]
export const captions = {
  introduce: 'Talk to Ken Stewart',
  talk: 'Sit down with Ken',
  office: 'Ask about the office',
  fight: 'Stand up to help Moretti',
  catch: 'Catch Stewart at the office',
  challenge: 'Answer Stewart',
  arrest: 'Arrest Kenneth Stewart',
  custody: 'Take Stewart into custody',
  steps: 'Return to Grey Street',
  thanks: 'Listen to Rosie',
  room: 'Ask about Room 1A',
  leave: 'Say goodbye',
  evening: 'Return to Mahoney’s',
  graham: 'Remember Crystal',
  joe: 'Hear Joey out',
  toast: 'To Crystal',
  last: 'Finish the case',
}
export type Beat = keyof typeof captions | Exhibit
const sequence: Beat[] = [
  'introduce',
  'talk',
  ...leads,
  'office',
  'fight',
  'catch',
  'challenge',
  'arrest',
  'custody',
  'steps',
  'thanks',
  'room',
  'leave',
  'evening',
  'graham',
  'joe',
  'toast',
  'last',
]
export function options(done: Beat[]): Beat[] {
  const next = sequence.find((k) => !done.includes(k))
  return !next
    ? []
    : leads.includes(next as Exhibit)
      ? leads.filter((k) => !done.includes(k))
      : [next]
}
function active(s?: SaveData) {
  return (
    s?.current === 'scene5' &&
    s.completed.includes('scene4') &&
    !s.completed.includes('scene5')
  )
}
const prefix = 'pub.'
export function finale(save = new Save(), rehearsal = false) {
  const source = save.read()
  const campaign = !rehearsal && active(source)
  const done: Beat[] = []
  if (campaign)
    for (const id of source!.evidence) {
      const key = id.slice(prefix.length) as Beat
      if (!id.startsWith(prefix) || key === 'last') continue
      // Earlier saves went straight to the stool and straight to the arrest.
      const next = options(done)[0]
      if (key === 'talk' && next === 'introduce') done.push('introduce')
      if (key === 'arrest' && next === 'challenge') done.push('challenge')
      if (options(done).includes(key)) done.push(key)
    }
  return {
    campaign,
    source,
    done,
    get choices() {
      return options(done)
    },
    advance(key: Beat) {
      if (!options(done).includes(key)) return false
      done.push(key)
      const now = save.read()
      if (
        campaign &&
        now &&
        active(now) &&
        !now.evidence.some(
          (id) =>
            id.startsWith(prefix) &&
            !done.includes(id.slice(prefix.length) as Beat),
        )
      ) {
        const evidence = [
          ...new Set([
            ...now.evidence.filter((id) => !id.startsWith(prefix)),
            ...done.map((k) => prefix + k),
          ]),
        ]
        if (key === 'last') save.completeScene('scene5', evidence)
        else save.write({ ...now, evidence })
      }
      return true
    },
  }
}
