/** Plain data for the overlay. The simulation fills it in, the interface only draws it. */
export type Panel =
  | { kind: 'memory'; id: string; left: number }
  | { kind: 'card'; ch: number; left: number }
  | { kind: 'keep'; what: 'sound' | 'picture'; fill: number; steady: boolean; label: string }
  | { kind: 'cricket'; runs: number; need: number; balls: number; swing: number; call: string }
  | { kind: 'beat'; label: string; pa: string; mark: number; from: number; to: number; done: number; need: number }
  | { kind: 'bout'; foe: number; grip: number; ring: number; tell: 'push' | 'pull' | 'left' | 'right' | null; wind: number; them: string; round: string; call: string }
  | { kind: 'carry'; pain: number; far: number }
  | { kind: 'day'; clock: number; end: number; knows: { who: string; facts: string[] }[]; heard: string; dusk: boolean; home: { id: string; left: boolean; had: boolean }[] }
  | { kind: 'cab'; rider: string; cash: number; tired: number; mood: string; clock: number; fare: string; bearing: number; far: number; bark: string; barkPa: string; speed: number }
  | { kind: 'cook'; step: number; steps: number; shelf: { id: string; en: string; pa: string }[]; pick: number; pot: string[]; note: string; notePa: string; heat: number; phase: 'pick' | 'stir' | 'done'; fill: number }
  | { kind: 'roof'; id: string; pitch: number; line: [number, number][]; off: number; turn: number; near: boolean; held: number }
  | { kind: 'book'; pages: { title: string; lines: string[] }[]; page: number }
  | { kind: 'end'; lines: { pa: string; en: string; art: string }[]; i: number; left: number };
