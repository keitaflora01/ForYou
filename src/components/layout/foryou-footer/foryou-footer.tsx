"use client"

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react"
import "./foryou-footer.css"
import { PILE, leanFor, nextPin, type CardKind } from "./pile-data"
import { CardFace } from "./card-faces"
import { Sticker } from "./sticker"
import { Wordmark } from "./wordmark"
import { LegalLine } from "./legal-line"

interface ForyouFooterProps {
  headline?: [string, string]
  intro?: string
  note?: string[]
  email?: string
}

const LABELS: Record<CardKind, string> = {
  balloon: "Birthday card",
  heart: "Thank you card",
  note: "Handwritten note",
  sketch: "Card editor sketch",
  rings: "Wedding card",
  snow: "Holiday card",
}

export default function ForyouFooter({
  headline = ["Chaque vœu mérite", "une carte rien que pour toi."],

  intro = "Crée, personnalise et génère de magnifiques cartes de vœux en quelques secondes, pour un anniversaire, un mariage, les fêtes ou simplement pour dire merci. Trouve les bons mots, choisis ton style et partage tes émotions.",

  note = ["foryou", "Des cartes créées avec amour", "Soulève-moi, il y a", "une surprise pour toi"],

  email = "hello@foryou.com",
}: ForyouFooterProps) {
  const root = useRef<HTMLElement | null>(null)
  const cards = useRef<(HTMLElement | null)[]>([])
  const [inView, setInView] = useState(false)
  const [arriving, setArriving] = useState(true)
  const [hover, setHover] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)

  // Les cartes apparaissent quand 20% du footer est visible.
  // Tous les setState sont dans "reveal", qui est appelé plus tard (observer ou timer),
  // jamais directement dans le corps de l'effet.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let t = 0

    const reveal = () => {
      setInView(true)
      if (reduce) setArriving(false)
      else t = window.setTimeout(() => setArriving(false), 1500)
    }

    if (typeof IntersectionObserver === "undefined") {
      t = window.setTimeout(reveal, 0)
      return () => window.clearTimeout(t)
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          reveal()
          io.disconnect()
        }
      },
      { threshold: 0.2 }
    )
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearTimeout(t)
    }
  }, [])

  const isUp = (i: number) => inView && (hover === i || focus === i || pinned === i)

  // Quand une carte se lève, on remet son inclinaison à zéro (on modifie seulement le DOM)
  const upKey = PILE.map((_, i) => (isUp(i) ? 1 : 0)).join("")
  useEffect(() => {
    cards.current.forEach((el, i) => {
      if (el && upKey[i] === "1") {
        el.style.setProperty("--tilt", "0deg")
        el.style.setProperty("--shift", "0px")
      }
    })
  }, [upKey])

  // La carte levée se penche vers la souris
  const onMove = (e: RPointerEvent) => {
    if (e.pointerType !== "mouse") return
    const i = hover ?? pinned
    if (i == null) return
    const el = cards.current[i]
    if (!el) return
    const r = el.getBoundingClientRect()
    const cw = el.offsetWidth
    const { tilt, shift } = leanFor((e.clientX - (r.left + r.width / 2)) / cw, cw)
    el.style.setProperty("--tilt", tilt.toFixed(2) + "deg")
    el.style.setProperty("--shift", shift.toFixed(1) + "px")
  }

  const enter = (i: number) => (e: RPointerEvent) => {
    if (e.pointerType === "mouse") setHover(i)
  }
  const leave = (i: number) => (e: RPointerEvent) => {
    if (e.pointerType === "mouse") setHover((h) => (h === i ? null : h))
  }

  const noteIndex = PILE.findIndex((c) => c.kind === "note")
  const noteUp = isUp(noteIndex)
  const rootCls = ["fy-root", inView ? "is-in" : "", inView && arriving ? "is-intro" : ""].filter(Boolean).join(" ")

  return (
    <footer ref={root} className={rootCls} aria-label="Site footer">
      <div className="fy-top">
        <div className="fy-copy">
          <h2 className="fy-h">
            <span>{headline[0]}</span>
            <span>{headline[1]}</span>
          </h2>
          <p className="fy-p">{intro}</p>
        </div>

        <div className="fy-stage" onPointerMove={onMove}>
          {PILE.map((c, i) => {
            const vars = {
              "--wcx": c.cx,
              "--ncx": c.ncx,
              "--wrest": c.rest,
              "--nrest": c.nrest,
              "--wlift": c.lift,
              "--nlift": c.nlift,
              "--rr": c.rr,
              "--lr": c.lr,
              "--dx": c.dx,
              "--z": c.z,
              "--i": i,
            } as CSSProperties
            const up = isUp(i)
            const cls = ["fy-card", "fy-" + c.kind, up ? "is-up" : ""].filter(Boolean).join(" ")
            return (
              <button
                key={c.id}
                type="button"
                ref={(el) => {
                  cards.current[i] = el
                }}
                className={cls}
                style={vars}
                aria-pressed={pinned === i}
                aria-label={LABELS[c.kind]}
                onPointerEnter={enter(i)}
                onPointerLeave={leave(i)}
                onFocus={() => setFocus(i)}
                onBlur={() => setFocus((f) => (f === i ? null : f))}
                onClick={() => setPinned((p) => nextPin(p, i))}
              >
                <span className="fy-face">
                  <CardFace kind={c.kind} lines={note} />
                </span>
              </button>
            )
          })}

          <a
            className={"fy-sticker" + (noteUp ? " is-up" : "")}
            style={{ "--wcx": PILE[noteIndex].cx, "--ncx": PILE[noteIndex].ncx } as CSSProperties}
            href={"mailto:" + email}
            aria-label={"Email foryou at " + email}
            tabIndex={noteUp ? 0 : -1}
            onPointerEnter={enter(noteIndex)}
            onPointerLeave={leave(noteIndex)}
            onFocus={() => setFocus(noteIndex)}
            onBlur={() => setFocus((f) => (f === noteIndex ? null : f))}
          >
            <Sticker />
          </a>
        </div>
      </div>

      <div className="fy-bottom">
        <Wordmark />
        <LegalLine />
      </div>
    </footer>
  )
}