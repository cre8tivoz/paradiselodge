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
  label: 'Lane gate',
  examine:
    'I could walk in off the lane, up the stairs and straight into 1A. Rosie wouldn’t see a thing from the desk.',
  entry:
    'Lane gate open. Wooden stairs to the shared verandah. Ask Rosie who uses the gate.',
  image: '/chapter/view-7.webp',
  alt: 'A timber gate stands ajar on the rear lane.',
}
export const hammerClue: EvidenceDef = {
  id: 'hammer',
  label: 'Hammer',
  examine:
    'There’s a dark stain on the head. Moretti, get a photograph of it against the shed before you bag it.',
  entry:
    'Hammer beside the chook run. Have the stain tested. Compare the head with the injury to Crystal’s temple.',
  image: '/chapter/view-15.webp',
  alt: 'A stained hammer leans against the shed beside the chicken wire.',
}
export const diaryClue: EvidenceDef = {
  id: 'diary',
  label: 'Diary page',
  examine: '“meeting M for lunch – mahoneys 3pm Tuesday”. Who’s M?',
  entry: 'Tuesday at three, Mahoney’s. Ask the staff who sat with Crystal.',
  image: '/chapter/diary-page.webp',
  alt: 'Handwritten lunch appointment with M at Mahoney’s on Tuesday at three.',
}
export const lighterClue: EvidenceDef = {
  id: 'lighter',
  label: 'Lighter',
  examine: 'Mahoney’s. Just about every pub in St Kilda gives these away.',
  entry: 'Mahoney’s lighter on the dresser beside the travel brochures.',
  image: '/chapter/view-21.webp',
  alt: 'A brass lighter on the dresser bears the name Mahoney’s.',
}
export const sillClue: EvidenceDef = {
  id: 'sill',
  label: 'Partial print',
  examine: 'Half a heel on the sill. Get a close-up before we walk through.',
  entry:
    'Partial tread mark at the French doors leading to the shared verandah.',
  image: '/chapter/view-22.webp',
  alt: 'A few dark lines from a shoe on the wooden threshold.',
}
export const statement: EvidenceDef = {
  id: 'statement',
  label: 'Rosie’s statement',
  examine: '',
  entry:
    'Rosie heard a bang at about two in the morning. She found Crystal on the bed in Room 1A.',
  image: '/chapter/view-19.webp',
  alt: 'Rosie Lodge in the parlour.',
}
export const ALL_EVIDENCE = [
  frame,
  note,
  ...bedsideEvidence,
  lighterClue,
  sillClue,
  hammerClue,
  lane,
  statement,
  diaryClue,
]
export const getEvidence = (id: string) => ALL_EVIDENCE.find((e) => e.id === id)
