import { Save } from '../core/save.ts'
import { ALL_EVIDENCE } from '../case/evidence.ts'

export const checks = ['crystal', 'victor', 'mark'] as const
export type Person = (typeof checks)[number]
export const names = {
  crystal: 'Crystal Beckham',
  victor: 'Victor Rakov',
  mark: 'Mark',
}
export const records = {
  crystal: [
    'BECKHAM, CRYSTAL',
    'Local contact • St Kilda',
    'Prior contact • drug use. No recent entries.',
    'Toxicology pending.',
  ],
  victor: [
    'RAKOV, VICTOR',
    'Previous convictions on file',
    'Known associate of the King Street crew.',
    'Last address • 14 Regent St, Prahran',
  ],
  mark: [
    'MARK  /  ID VERIFIED',
    'No criminal record found',
    'Search key • signed witness statement.',
    'End of search.',
  ],
}
export const stations = {
  hatch: ['Forensics', 'Hand in'],
  coffee: ['Coffee urn', 'Pour'],
  desk: ['CID terminal', 'Use'],
  board: ['Local board', 'Inspect'],
  phone: ['Desk phone', 'Call'],
  guest: ['Witness', 'Talk'],
  exit: ['CID exit', 'Leave'],
}
export type Site = keyof typeof stations
// The dependency list is also the order suggested by guided walking.
export const tasks = {
  hammerIn: [
    'hatch',
    'Hand the hammer to Forensics.',
    'Hammer handed in. Toxicology due in a day or two.',
  ],
  crystal: [
    'desk',
    'Check Crystal Beckham’s history.',
    'Crystal Beckham • prior contact. Toxicology pending.',
  ],
  coffee: [
    'coffee',
    'Pour a coffee while you wait for prints.',
    'Coffee poured.',
  ],
  prints: [
    'desk',
    'Take the print report from Moretti.',
    'Prints lifted from the hammer handle identify Victor Rakov.',
  ],
  victor: [
    'desk',
    'Run Rakov’s history on the terminal.',
    'Victor Rakov • priors, King Street crew. 14 Regent Street, Prahran.',
  ],
  venues: [
    'board',
    'Find Mahoney’s on the local board.',
    'Mahoney’s is near the Espy. Crystal’s lighter and diary both point to Mahoney’s.',
  ],
  identified: [
    'phone',
    'Ring Rosie about the man in the photograph.',
    'Rosie recognises the man in the photograph. Mark, Crystal’s ex.',
  ],
  statement: [
    'guest',
    'Take Mark’s statement in Interview 2.',
    'Mark confirms Tuesday at three. He left at seven to work the door at the Espy. Crystal stayed at Mahoney’s. He says he was on the door again on Friday night. Check with the bar staff. Crystal was counting the sleeps until her trip. She never told him where.',
  ],
  mark: [
    'desk',
    'Check Mark’s history using his statement.',
    'Mark • no criminal record found.',
  ],
} as const
export type Task = keyof typeof tasks
export const order = Object.keys(tasks) as Task[]
const needs: Record<Task, Task[]> = {
  hammerIn: [],
  crystal: ['hammerIn'],
  coffee: ['hammerIn'],
  prints: ['crystal', 'coffee'],
  victor: ['prints'],
  venues: ['hammerIn'],
  identified: ['venues'],
  statement: ['identified'],
  mark: ['statement'],
}
export const eligible = (done: Set<Task>, task: Task): boolean =>
  needs[task].every((t) => done.has(t))
export function investigation(save = new Save(), interviewPreview = false) {
  const source = interviewPreview ? undefined : save.read()
  const main =
    !!source?.completed.includes('scene1') &&
    !source.completed.includes('scene2')
  const replay = !!source?.completed.includes('scene2')
  // A review link can be opened on another device without overwriting a campaign.
  const slot = interviewPreview
    ? undefined
    : main
      ? save
      : new Save('paradise-lodge.v2.cid.' + (replay ? 'replay' : 'preview'))
  const lodged = source?.completed.includes('scene1')
    ? source.evidence
    : ALL_EVIDENCE.filter((e) => e.id !== 'statement').map((e) => e.id)
  const clues = ALL_EVIDENCE.filter((e) => lodged.includes(e.id))
  const done = new Set<Task>()
  const ids = interviewPreview
    ? order.slice(0, order.indexOf('statement')).map((t) => 'cid.' + t)
    : (slot?.read()?.evidence ?? [])
  for (const t of order)
    if (ids.includes('cid.' + t) && eligible(done, t)) done.add(t)
  const data = () => [
    ...clues.map((e) => e.id),
    ...[...done].map((t) => 'cid.' + t),
  ]
  function file(t: Task) {
    if (!eligible(done, t) || done.has(t)) return false
    done.add(t)
    slot?.write({
      version: 1,
      current: 'scene2',
      completed: ['scene1'],
      evidence: data(),
    })
    return true
  }
  const next = () => order.find((t) => !done.has(t))
  return {
    done,
    clues,
    main,
    replay,
    file,
    next,
    get site(): Site {
      const t = next()
      return t ? tasks[t][0] : 'exit'
    },
    get lead() {
      const t = next()
      return t ? tasks[t][1] : 'Head out to find Victor Rakov in Prahran.'
    },
    finish() {
      if (next()) return false
      if (main) save.completeScene('scene2', data())
      else slot?.clear()
      return true
    },
  }
}

export function lookup(input: string, done: Set<Task>) {
  const words = input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
  if (!words.length) return
  return checks.find(
    (k, i) =>
      eligible(done, k) &&
      ([String(i + 1), '0' + (i + 1)].includes(input.trim()) ||
        words.every((word) =>
          names[k].toLowerCase().split(' ').includes(word),
        )),
  )
}
