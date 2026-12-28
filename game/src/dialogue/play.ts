import { playClips } from './voices.ts'
import { recording, type Spoken } from './stage2.ts'

export function play(...ids: Spoken[]) {
  return playClips(...ids.map(recording))
}
