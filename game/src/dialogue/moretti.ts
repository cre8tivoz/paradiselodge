import { script } from './script.ts'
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
          ? script['01-joey-reception']
          : outside
            ? script['51-joey-outside']
            : hasFrame
              ? script['50-joey-upright']
              : script['49-joey-doorway'],
        choices: [
          ...(file.has('hammer')
            ? [
                {
                  id: 'hammer',
                  label: script['36-graham-hammer'],
                  next: 'hammer',
                },
              ]
            : []),
          arrival
            ? {
                id: 'desk',
                label: script['02-graham-who-inside'],
                next: 'desk',
              }
            : hasFrame
              ? {
                  id: 'angle',
                  label: script['54-graham-who-could-see'],
                  next: 'angle',
                }
              : {
                  id: 'dust',
                  label: script['52-graham-dresser'],
                  next: 'dust',
                },
          hasNote
            ? {
                id: 'flight',
                label: script['58-graham-destination'],
                next: 'flight',
              }
            : {
                id: 'rosie',
                label: script['04-graham-rosie-report'],
                next: 'rosie',
              },
          ...(atBed
            ? [{ id: 'bed', label: script['55-graham-moved'], next: 'bed' }]
            : []),
          ...(file.has('lane')
            ? [{ id: 'lane', label: script['39-graham-gate'], next: 'lane' }]
            : []),
          { id: 'leave', label: script['06-graham-minute'], next: 'leave' },
        ],
      },
      desk: response('desk', script['03-joey-manager']),
      hammer: response('hammer', script['37-joey-check-stain']),
      lane: response('lane', script['40-joey-bins']),
      bed: response(
        'bed',
        file.has('temple')
          ? script['57-joey-temple']
          : script['56-joey-untouched'],
      ),
      angle: response('angle', script['23-joey-sightline']),
      dust: response('dust', script['53-joey-dust']),
      flight: response('flight', script['59-joey-agent']),
      rosie: response('rosie', script['05-joey-found-crystal']),
      leave: { id: 'leave', speaker, line: '' },
    },
  }
}

// Observations available before filing as well as afterwards.
export const observations: Record<string, string> = {
  needle: script['16-joey-pathologist'],
  sling: script['18-joey-one-hand'],
  temple: script['21-joey-photographer'],
  frame: script['23-joey-sightline'],
  note: script['25-joey-ticket'],
  lighter: script['27-joey-bar'],
  sill: script['30-joey-scale'],
  hammer: script['37-joey-check-stain'],
  lane: script['40-joey-bins'],
  diary: script['46-joey-mahoney'],
}
