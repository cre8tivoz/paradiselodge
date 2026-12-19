export interface EvidenceDef {
  readonly id: string
  readonly label: string
  readonly examine: string
  readonly entry: string
  readonly image: string
  readonly alt: string
}

export const frame: EvidenceDef = {
  id: 'frame',
  label: 'Framed photograph',
  examine:
    'Clean patch in the dust. Same size as the frame. Someone’s stood it up facing the bed.',
  entry:
    'Frame upright. Clean rectangle in the dust in front of it. Who moved it?',
  image: '/art/photo-in-frame.jpg',
  alt: 'Crystal laughing beside a man in a black shirt at a pub.',
}
export const note: EvidenceDef = {
  id: 'note',
  label: 'Handwritten note',
  examine:
    '“Fly out April 6th! Can’t wait!” Six weeks away. Where was she going?',
  entry: 'Flight planned for 6 April. Check with Rosie.',
  image: '/art/note.jpg',
  alt: 'Fly out April 6th! Can’t wait!',
}
export const bedsideEvidence: readonly EvidenceDef[] = [
  {
    id: 'needle',
    label: 'Syringe',
    examine: 'One mark in the crook of her arm. I can’t see any older ones.',
    entry: 'Syringe still in place. One visible puncture.',
    image: '/room/bed-needle.webp',
    alt: 'A syringe at the bend of Crystal’s arm.',
  },
  {
    id: 'sling',
    label: 'Rubber tie',
    examine:
      'Still tight. The end’s tucked under. I’d like to see someone do that with one hand.',
    entry: 'Rubber tie fastened neatly above the elbow. Who tied it?',
    image: '/room/bed-tie.webp',
    alt: 'A narrow rubber tie above her elbow.',
  },
  {
    id: 'temple',
    label: 'Left temple',
    examine:
      'There. Just under her fringe. A bruise at the temple. I want a photograph before anyone moves her.',
    entry: 'Bruising at the left temple. Ask the pathologist about the injury.',
    image: '/room/bed-temple.webp',
    alt: 'A faint bruise beside Crystal’s left eyebrow, under her fringe.',
  },
]
export const lane: EvidenceDef = {
  id: 'lane',
  label: 'The back stairs',
  examine:
    'I could walk in off the lane, up the stairs and straight into 1A. Rosie wouldn’t see a thing from the desk.',
  entry:
    'Lane gate open. Wooden stairs to the shared verandah. Ask Rosie who uses the gate.',
  image: '/room/steps.webp',
  alt: 'Wooden stairs lead down to a path and an open gate onto the lane.',
}
export const ALL_EVIDENCE = [frame, note, ...bedsideEvidence, lane]
export const getEvidence = (id: string) => ALL_EVIDENCE.find((e) => e.id === id)
