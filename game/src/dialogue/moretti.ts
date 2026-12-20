import type { CaseFile } from '../case/casefile.ts'
import type { DialogueGraph } from './graph.ts'

export function atDresser(
  file: CaseFile,
  outside = false,
  arrival = false,
): DialogueGraph {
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
          label: 'Back to the investigation',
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
        line: arrival
          ? 'Rosie’s at reception, sir. Straight through the front door and on your right.'
          : outside
            ? 'What have you got, sir?'
            : hasFrame
              ? 'You reckon someone stood it up, sir?'
              : 'Where do you want me, Detective?',
        choices: [
          ...(file.has('hammer')
            ? [
                {
                  id: 'hammer',
                  label: 'What about the hammer?',
                  next: 'hammer',
                },
              ]
            : []),
          arrival
            ? { id: 'desk', label: 'Who’s inside?', next: 'desk' }
            : hasFrame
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
      desk: response(
        'desk',
        'Rosie Lodge. She manages the place. I’ll come up to 1A with you.',
      ),
      hammer: response(
        'hammer',
        'I’ll get a photo showing exactly where it was, sir. Then I’ll bag it separately and have the lab check the stain.',
      ),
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
        'She found Crystal on the bed, sir. She can tell you the rest herself.',
      ),
      leave: { id: 'leave', speaker, line: '' },
    },
  }
}

// Observations available before filing as well as afterwards.
export const observations: Record<string, string> = {
  needle:
    'Just the one mark, sir. I’ll ask the pathologist about it before we put anything down as an overdose.',
  sling:
    'If she did that herself, how’d she tuck the end in? Try it with one hand.',
  temple:
    'Under her fringe? I see it. I’ll get the photographer up here before they move her.',
  frame:
    'From here, I can see the side of it. You’d have to be on the bed to see their faces.',
  note: 'Six weeks away. I’ll ask Rosie if Crystal left a ticket or a receipt downstairs.',
  lighter:
    'Mahoney’s is just up the road. Someone behind the bar might remember who she drank with.',
  sill: 'Mind where you step, sir. We’ll need a scale beside that heel before we photograph it.',
  hammer:
    'I’ll get a photo showing exactly where it was, sir. Then I’ll bag it separately and have the lab check the stain.',
  lane: 'I’ll ask Rosie. And I’ll get someone round to the lane before the bins go out.',
  diary:
    'Mahoney’s again. I’ll find out who was working Tuesday afternoon. Someone might remember M.',
}
