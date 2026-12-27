import { playClips } from './voices.ts'
import { clip, type Cue } from './stage1.ts'

export function play(...ids: Cue[]) {
  void playClips(...ids.map(clip))
}
