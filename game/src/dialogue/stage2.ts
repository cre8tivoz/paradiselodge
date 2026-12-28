import { clip, type Cue } from './stage1.ts'

// Cue numbers follow the approved script, including the gaps for Miller.
export const replies = {
  '2.18':
    'Yeah, that’s me. We used to go out. Why? What’s happened to Crystal?',
  '2.20': 'Christ. I thought you were going to tell me she was in trouble.',
  '2.22':
    'M. Yeah, that’s me. We had lunch at Mahoney’s. I left at seven to work the door at the Espy. Crystal stayed on.',
  '2.24':
    'On the door again. At the Espy. Ask the bar staff. They’ll tell you.',
  '2.26':
    'She’d been clean a year. Look, she was really excited about this trip. Every time I saw her she’d tell me how many sleeps she had left.',
  '2.28': 'I don’t know. She wouldn’t tell me.',
  '3.05':
    'That young bloke of yours. How’d he know I was coming over the fence?',
  '3.07': 'I’d bloody hope so. It’s my hammer.',
  '3.09': 'I never hit her. She was already dead when I got there.',
  '3.11': 'It wasn’t me. I was just sent to look for something.',
  '3.13': 'Her diary. She was keeping notes on someone.',
  '3.15': 'The Prime Minister, Detective.',
  '3.17':
    'Oh, for fuck’s sake. I’ll tell you. But if you tell ’em I snitched, I’m done for.',
  '3.19': 'Ken Stewart.',
  '3.21': 'Yeah. Crystal was blackmailing him.',
  '4.02': 'Yeah, I knew Crystal. She was in here that night.',
  '4.03': 'What do you want to know?',
  '4.05': 'She stopped for another drink. What of it?',
  '4.07': 'Used to give ’em out by the box. You want one?',
  '4.09': 'He’d sell his own mother to get out of a cell.',
  '4.12': 'Get your fuckin’ hands off me, copper. I didn’t do shit.',
  '4.14': 'That bitch was fleecing me for a grand a month. She had to go.',
} as const

export type Reply = keyof typeof replies
export type Spoken = Cue | Reply
export function recording(id: Spoken) {
  return id in replies ? '/voices/stage2/' + id + '.mp3' : clip(id as Cue)
}
