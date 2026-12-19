import type { CaseFile } from '../case/casefile.ts'
import type { DialogueGraph } from './graph.ts'

export function atDresser(file: CaseFile, outside = false): DialogueGraph {
  const hasFrame = file.has('frame')
  const hasNote = file.has('note')
  const atBed = file.has('temple') || file.has('needle') || file.has('sling')
  const speaker = 'Constable Joey Moretti'
  function response(id: string, line: string) {
    return {
      id,
      speaker,
      line,
      choices: [
        {
          id: 'back',
          label: outside ? 'Back to the verandah' : 'Back to the room',
          next: 'leave',
        },
        { id: 'again', label: 'Ask something else', next: 'ask' },
      ],
    }
  }
  return {
    id: 'moretti.dresser',
    start: 'ask',
    nodes: {
      ask: {
        id: 'ask',
        speaker,
        line: outside
          ? 'What have you got, sir?'
          : hasFrame
            ? 'You reckon someone stood it up, sir?'
            : 'Where do you want me, Detective?',
        choices: [
          hasFrame
            ? {
                id: 'angle',
                label: 'Who could see it from there?',
                next: 'angle',
              }
            : {
                id: 'dust',
                label: 'Have a look at the dresser.',
                next: 'dust',
              },
          hasNote
            ? {
                id: 'flight',
                label: 'Find out where she was going.',
                next: 'flight',
              }
            : { id: 'rosie', label: 'What did Rosie tell you?', next: 'rosie' },
          ...(atBed
            ? [{ id: 'bed', label: 'Has anyone moved Crystal?', next: 'bed' }]
            : []),
          ...(file.has('lane')
            ? [{ id: 'lane', label: 'Who uses the back gate?', next: 'lane' }]
            : []),
          { id: 'leave', label: 'Give me a minute.', next: 'leave' },
        ],
      },
      lane: response(
        'lane',
        'I’ll ask Rosie. And I’ll get someone round to the lane before the bins go out.',
      ),
      bed: response(
        'bed',
        file.has('temple')
          ? 'I haven’t touched her, sir. I’ll get the photographer to start with her temple.'
          : 'I haven’t touched her. I’ll check who came in before us.',
      ),
      angle: response(
        'angle',
        'From here, I can see the side of it. You’d have to be on the bed to see their faces.',
      ),
      dust: response('dust', 'See the dust, sir? Just in front of the photo.'),
      flight: response(
        'flight',
        'I’ll ask Rosie. If Crystal booked through an agent, there might be a receipt.',
      ),
      rosie: response(
        'rosie',
        'Rosie says she heard a bang about two. Reckons you’d never get any sleep here if you got up every time.',
      ),
      leave: { id: 'leave', speaker, line: '' },
    },
  }
}
