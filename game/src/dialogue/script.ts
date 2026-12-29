// Approved Chapter One takes. The same lines drive captions and playback.
export const script = {
  '01-joey-reception':
    'Rosie’s at reception, sir. Straight through the front door and on your right.',
  '02-graham-who-inside': 'Who’s inside?',
  '03-joey-manager':
    'Rosie Lodge. She manages the place. I’ll come up to 1A with you.',
  '04-graham-rosie-report': 'What did Rosie tell you?',
  '05-joey-found-crystal':
    'She found Crystal on the bed, sir. She can tell you the rest herself.',
  '06-graham-minute': 'Give me a minute.',
  '07-graham-introduce': 'Rosie? Graham Miller. You found her?',
  '08-rosie-discovery': 'I went up to 1A and there she was, lying on the bed.',
  '09-graham-which-floor': 'Which floor?',
  '10-rosie-first-floor':
    'First floor, Detective. I’ll wait for you in the parlour.',
  '11-joey-stairs': 'First floor, sir. Round to the right.',
  '12-joey-door': 'This is 1A, sir. I’ll stay by the door.',
  '13-graham-thought-shoes': 'Still in her shoes. On top of the bedspread.',
  '14-joey-look-closely':
    'I haven’t touched her, sir. Have a look at her arm and just under her fringe.',
  '15-graham-thought-puncture':
    'One mark in the crook of her arm. I can’t see any older ones.',
  '16-joey-pathologist':
    'Just the one mark, sir. I’ll ask the pathologist about it before we put anything down as an overdose.',
  '17-graham-thought-rubber-tie': 'Still tight. The end’s tucked under.',
  '18-joey-one-hand':
    'If she did that herself, how’d she tuck the end in? Try it with one hand.',
  '19-graham-thought-bruise':
    'There. Just under her fringe. A bruise at the temple.',
  '20-graham-photograph': 'I want a photograph before anyone moves her.',
  '21-joey-photographer':
    'Under her fringe? I see it. I’ll get the photographer up here before they move her.',
  '22-graham-thought-frame':
    'Clean patch in the dust. Same size as the frame. Someone’s stood it up facing the bed.',
  '23-joey-sightline':
    'From here, I can see the side of it. You’d have to be on the bed to see their faces.',
  '24-graham-thought-six-weeks': 'Six weeks away. Where was she going?',
  '25-joey-ticket':
    'Six weeks away. I’ll ask Rosie if Crystal left a ticket or a receipt downstairs.',
  '26-graham-thought-lighter':
    'Mahoney’s. Just about every pub in St Kilda gives these away.',
  '27-joey-bar':
    'Mahoney’s is just up the road. Someone behind the bar might remember who she drank with.',
  '28-graham-thought-print': 'Half a heel on the sill.',
  '29-graham-close-up': 'Get a close-up before we walk through.',
  '30-joey-scale':
    'Mind where you step, sir. We’ll need a scale beside that heel before we photograph it.',
  '31-joey-unfinished': 'You finished in here, sir?',
  '32-joey-clear': 'After you, sir. Mind the sill.',
  '33-joey-wire': 'By the wire, sir. Against the shed.',
  '34-graham-thought-stain': 'There’s a dark stain on the head.',
  '35-graham-bag-hammer':
    'Moretti, get a photograph of it against the shed before you bag it.',
  '36-graham-hammer': 'What about the hammer?',
  '37-joey-check-stain':
    'I’ll get a photo showing exactly where it was, sir. Then I’ll bag it separately and have the lab check the stain.',
  '38-graham-thought-lane-access':
    'I could walk in off the lane, up the stairs and straight into 1A. Rosie wouldn’t see a thing from the desk.',
  '39-graham-gate': 'Who uses the back gate?',
  '40-joey-bins':
    'I’ll ask Rosie. And I’ll get someone round to the lane before the bins go out.',
  '41-joey-kitchen':
    'Straight through the kitchen, sir. Rosie’s waiting in the parlour.',
  '42-joey-hall': 'Parlour’s on your right, just past the stairs.',
  '43-joey-coffee-table':
    'She’s kept the diary for us. There, on the coffee table.',
  '44-rosie-tuesday':
    'Her diary’s on the coffee table, Detective. Have a look at what she wrote for Tuesday.',
  '45-graham-thought-initial': 'Who’s M?',
  '46-joey-mahoney':
    'Mahoney’s again. I’ll find out who was working Tuesday afternoon. Someone might remember M.',
  '47-rosie-farewell':
    'Crystal was one of my favourite girls. I hope you find whoever did this to her. She definitely didn’t OD.',
  '48-joey-station': 'I’ll meet you at the station, sir.',
  '49-joey-doorway': 'Where do you want me, Detective?',
  '50-joey-upright': 'You reckon someone stood it up, sir?',
  '51-joey-outside': 'What have you got, sir?',
  '52-graham-dresser': 'Have a look at the dresser.',
  '53-joey-dust': 'See the dust, sir? Just in front of the photo.',
  '54-graham-who-could-see': 'Who could see it from there?',
  '55-graham-moved': 'Has anyone moved Crystal?',
  '56-joey-untouched':
    'I haven’t touched her. I’ll check who came in before us.',
  '57-joey-temple':
    'I haven’t touched her, sir. I’ll get the photographer to start with her temple.',
  '58-graham-destination': 'Find out where she was going.',
  '59-joey-agent':
    'I’ll ask Rosie. If Crystal booked through an agent, there might be a receipt.',
  '60-joey-desk-first': 'Best speak to Rosie at reception first, sir.',
  '61-joey-find-rosie': 'Rosie’s at reception, sir.',
  '62-joey-room-first': 'We’ve still got 1A to look at, sir.',
  '63-joey-sill': 'There’s a mark on the sill, sir. Mind your feet.',
  '64-joey-boards': 'The boards run all the way round to the back stairs.',
  '65-joey-shed': 'You can see the shed from up here, sir.',
  '66-joey-last-step': 'I’ll come down with you. Watch that last step.',
  '67-joey-chook-run': 'There’s something by the chook run, sir.',
  '68-joey-lane-gate': 'We haven’t checked the lane gate, sir.',
} as const

type Take = keyof typeof script
const takes = new Map<string, Take>(
  (Object.keys(script) as Take[]).map((id) => [script[id], id]),
)

export function voiceId(line: string) {
  return takes.get(line)
}

export function voiceClip(line: string) {
  const id = voiceId(line)
  return id && '/voices/one/' + id + '.mp3'
}

// Handwriting stays on screen. Only Miller’s reaction is voiced.
export const clueLines: Record<string, readonly string[]> = {
  bed: [script['13-graham-thought-shoes']],
  needle: [script['15-graham-thought-puncture']],
  sling: [script['17-graham-thought-rubber-tie']],
  temple: [script['19-graham-thought-bruise'], script['20-graham-photograph']],
  frame: [script['22-graham-thought-frame']],
  note: [script['24-graham-thought-six-weeks']],
  lighter: [script['26-graham-thought-lighter']],
  sill: [script['28-graham-thought-print'], script['29-graham-close-up']],
  hammer: [script['34-graham-thought-stain'], script['35-graham-bag-hammer']],
  lane: [script['38-graham-thought-lane-access']],
  diary: [script['45-graham-thought-initial']],
}
