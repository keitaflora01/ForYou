export type CardKind = "balloon" | "heart" | "note" | "sketch" | "rings" | "snow"

export interface PileCard {
  id: string
  kind: CardKind
  cx: number
  ncx: number
  rest: number
  nrest: number
  lift: number
  nlift: number
  rr: number
  lr: number
  dx: number
  z: number
}

export const PILE: PileCard[] = [
  { id: "birthday", kind: "balloon", cx: 0.137, ncx: 0.17, rest: 0.75, nrest: 0.62, lift: 1.56, nlift: 1.45, rr: 3, lr: -3, dx: 0, z: 1 },
  { id: "thanks", kind: "heart", cx: 0.268, ncx: 0.31, rest: 0.42, nrest: 0.38, lift: 1.5, nlift: 1.4, rr: -14, lr: -5, dx: 0, z: 2 },
  { id: "note", kind: "note", cx: 0.44, ncx: 0.46, rest: 0.82, nrest: 0.98, lift: 1.52, nlift: 1.55, rr: 3, lr: 4, dx: 0, z: 3 },
  { id: "editor", kind: "sketch", cx: 0.565, ncx: 0.6, rest: 0.54, nrest: 0.46, lift: 1.72, nlift: 1.5, rr: -3, lr: 5, dx: 0.02, z: 5 },
  { id: "wedding", kind: "rings", cx: 0.703, ncx: 0.73, rest: 1.02, nrest: 0.86, lift: 2.0, nlift: 1.62, rr: -4, lr: 5, dx: 0.17, z: 4 },
  { id: "holiday", kind: "snow", cx: 0.872, ncx: 0.8, rest: 0.72, nrest: 0.6, lift: 1.55, nlift: 1.45, rr: 9, lr: 13, dx: -0.05, z: 6 },
]

/** La carte levée se penche vers le pointeur de la souris. */
export function leanFor(offset: number, cw: number) {
  const o = Math.max(-1, Math.min(1, offset))
  return { tilt: o * 2.4, shift: o * cw * 0.035 }
}

/** Clic sur une carte : si elle est déjà épinglée on la lâche, sinon on l'épingle. */
export function nextPin(pinned: number | null, clicked: number): number | null {
  return pinned === clicked ? null : clicked
}