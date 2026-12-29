import { bar, distance, door, type Point } from './layout.ts'
import { confrontation, escape, escapeAt, splitAt } from './blocking.ts'

export type Phase =
  'bar' | 'accusation' | 'noise' | 'separate' | 'help' | 'warning' | 'chase'
export type Player = Point & { yaw: number; pitch: number }
export const turnTo = (p: Player, goal: Point) => {
  const d = Math.atan2(p.x - goal.x, p.z - goal.z) - p.yaw
  return Math.atan2(Math.sin(d), Math.cos(d))
}

// Only the actors run on a timeline. The player can leave the bar, look away
// or intervene while they're moving. Never advance this clock from a paused tab.
export class Encounter {
  phase: Phase = 'bar'
  speech: 'silent' | 'pending' | 'finished' = 'silent'
  elapsed = 0
  fight = -1
  help = -1
  flight = -1
  standing = true
  private responded = false
  private initialDistance = 0
  constructor(chase: boolean) {
    if (chase) {
      this.phase = 'chase'
      this.fight = splitAt + 5
      this.help = 5
      this.flight = escapeAt
    }
  }
  change(phase: Phase) {
    this.speech = 'silent'
    this.phase = phase
    this.elapsed = 0
  }
  get target() {
    if (this.phase === 'chase') return escape(this.flight)
    if (this.phase === 'warning' || (this.fight < 0 && this.phase !== 'noise'))
      return bar
    return confrontation
  }
  respond() {
    this.standing = true
    this.responded = true
  }
  private lineDone(readingTime: number) {
    return (
      this.speech === 'finished' ||
      (this.speech === 'silent' && this.elapsed >= readingTime)
    )
  }
  step(dt: number, p: Player, walking: boolean, cone: number) {
    this.elapsed += dt
    if (this.fight >= 0) this.fight += dt
    if (this.help >= 0) this.help += dt
    if (this.flight >= 0) this.flight += dt
    const range = distance(p, confrontation)
    switch (this.phase) {
      case 'accusation':
        if (this.lineDone(5)) this.change('noise')
        break
      case 'noise':
        // The argument is already in progress. Wait for a sight line before
        // Joey crosses the aisle so slow turns don't miss him.
        if (Math.abs(turnTo(p, confrontation)) < cone || range < 1.83) {
          this.fight = 0
          this.initialDistance = range
          this.change('separate')
        }
        break
      case 'separate':
      case 'help':
        if (walking && (range < 2.22 || this.initialDistance - range > 0.27))
          this.respond()
        if (this.fight >= splitAt) {
          if (this.responded) {
            this.help = 0
            this.change('warning')
          } else if (this.phase !== 'help') this.change('help')
        }
        break
      case 'warning':
        if (
          this.lineDone(2.4) &&
          (Math.abs(turnTo(p, bar)) < cone ||
            distance(p, door) < 2.55 ||
            (this.elapsed > 3.3 && walking && p.z < -1.55))
        ) {
          this.flight = 0
          this.change('chase')
        }
        break
    }
  }
  canCatch(p: Point) {
    return (
      this.phase === 'chase' &&
      this.flight >= escapeAt - 0.29 &&
      distance(p, this.target) < 1.6
    )
  }
}
