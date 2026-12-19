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
export const ALL_EVIDENCE = [frame, note]
export const getEvidence = (id: string) => ALL_EVIDENCE.find((e) => e.id === id)
