// Approved spoken captions. IDs stay stable across alternate routes.
export const lines = {
  '2.01': 'That hammer needs to go to Forensics.',
  '2.02':
    'Found this by the chook run at the Paradise Lodge. Check the stain for me. See if you can lift any prints off the handle.',
  '2.03':
    'Tox screen’ll be a day or two, sir. I’ll bring the prints over as soon as I’ve got them.',
  '2.04': 'Still waiting on tox. They’re checking the hammer for prints.',
  '2.05': 'Still waiting on tox. The prints are Rakov’s.',
  '2.06': 'Been sitting here since the early shift. It’ll do.',
  '2.07': 'One was plenty.',
  '2.08':
    'Sir? Got the prints off the hammer handle. Victor Rakov. Thought you’d want a look before your coffee goes cold.',
  '2.09':
    'So Rakov handled the hammer. Doesn’t mean he swung it. Let’s see what we’ve got on him.',
  '2.10': 'Mahoney’s. I’ll check the board.',
  '2.11':
    'There it is. Mahoney’s. Near the Espy. Same name on the lighter and in Crystal’s diary. Rosie might know the bloke in that photo.',
  '2.12':
    'No one waiting. I still need a name for the bloke in that photograph.',
  '2.13': 'If he’s been round the Lodge, Rosie’ll remember him.',
  '2.14':
    'Rosie? Graham Miller. There’s a photo of Crystal with a bloke in a black shirt. Hair tied back. Ring a bell?',
  '2.15':
    'Ponytail? Black shirt? That’s Mark. They used to go together. I’ll tell him you want a word.',
  '2.16': 'Mark’s here. Interview Two.',
  '2.17': 'Mark? Is that you with Crystal?',
  '2.19': 'I’m sorry, Mark. Crystal’s dead.',
  '2.21': 'Tuesday, three o’clock. Lunch with M. Is that you, Mark?',
  '2.23': 'And last night, Mark? Where were you?',
  '2.25': 'Could it have been an accident, Mark?',
  '2.27': 'Where was she going?',
  '2.29':
    'Mark left Crystal at Mahoney’s on Tuesday. Still need to check Friday night with the bar staff. Rakov’s prints are on the hammer.',
  '2.30': 'Come on, Joey. Let’s pay him a visit.',
  '3.01': 'You can stop looking now, sir.',
  '3.02': 'Came straight over and landed at my feet, sir.',
  '3.03': 'Good work, Joey.',
  '3.04': 'Bring him in.',
  '3.06': 'Your prints are on the handle, Victor.',
  '3.08': 'Then who hit Crystal with it?',
  '3.10': 'What do you mean, she was already dead?',
  '3.12': 'What?',
  '3.14': 'Who?',
  '3.16':
    'Don’t be a smartarse, mate. Your prints are on the hammer. That boot print on the sill? I reckon it’s yours. And you’ve just told me you were there.',
  '3.18': 'Give me a name.',
  '3.20': 'The publican at Mahoney’s?',
  '3.22': 'Want me to pull the car around, sir?',
  '3.23': 'Well, it’s a nice day for the pub after all.',
  '4.01':
    'I’m here about Crystal Beckham’s death. Did you see her Friday night?',
  '4.04':
    'Crystal’s diary puts her here Tuesday. Did she stay after Mark left?',
  '4.06': 'How did a Mahoney’s lighter end up in Crystal’s room?',
  '4.08': 'Rakov says Crystal was blackmailing you. Was she?',
  '4.10':
    'Crystal was blackmailing you for selling gear across the bar. Let’s see your office.',
  '4.11': 'Stewart’s off, sir. I’ve got this.',
  '4.13': 'I’ll ruin you now or ruin you later. Your choice.',
  '4.15':
    'Kenneth Stewart, you’re under arrest for the murder of Crystal Beckham.',
  'E.01':
    'We got him, Rosie. The bloke who killed Crystal. Tox came back. No drugs in her system. She was clean. They set the whole thing up.',
  'E.02':
    'Yeah. They thought we’d just look the other way because she was an ex-junkie.',
  'E.03':
    'Thanks, Graham. You know, I don’t like the coppers, but you’re not so bad.',
  'E.04': 'So what are you going to do with Room 1A now?',
  'E.05':
    'Well, it’s not the first time we’ve lost someone like this. Probably won’t be the last. I’ve got work to do. Time to get cleaning.',
  'E.06': 'Right, bugger off. Off to the pub you go, mate.',
  'E.07':
    'I met Crystal a couple of times when I was a junior detective. Nice girl. Troubled, like most of the ones that come round St Kilda. Bloody shame her life ended like that.',
  'E.08':
    'That’s the problem with St Kilda. It eats people for breakfast. Right, Joey?',
  'E.09':
    'Too right, boss. You taught me a couple of things on this one. Read between the lines. And if something’s a bit grubby, question it. Then be grubbier yourself.',
  'E.10': 'To Crystal.',
} as const
export type Cue = keyof typeof lines
export const clip = (id: Cue) => '/voices/stage1/' + id + '.mp3'
