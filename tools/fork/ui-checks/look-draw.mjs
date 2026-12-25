// The type, shapes and photo-like scenes that look-covers.mjs puts covers together from, as SVG
// text (see README.md). The Mac's own `sips` turns the SVG into pictures.
import { png } from "./made-media.mjs"

/** A steady stream of numbers from 0 to 1 for a text, so a cover is the same in every run. */
export function chance(text) {
  let state = 2166136261
  for (const letter of text)
    state = Math.imul(state ^ letter.codePointAt(0), 16777619)
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507)
    state = Math.imul(state ^ (state >>> 13), 3266489909)
    state ^= state >>> 16
    return (state >>> 0) / 4294967296
  }
}

export const xml = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")

// --- Type --------------------------------------------------------------------------------------

/** Fonts every Mac has: how wide a small and a capital letter are, as a part of the size. */
export const FONTS = {
  "American Typewriter": [0.57, 0.72],
  "Avenir Next": [0.58, 0.72],
  "Avenir Next Condensed": [0.45, 0.54],
  Baskerville: [0.48, 0.7],
  "Bodoni 72": [0.48, 0.68],
  Copperplate: [0.68, 0.78],
  "DIN Condensed": [0.4, 0.44],
  Didot: [0.52, 0.72],
  Futura: [0.55, 0.68],
  Georgia: [0.55, 0.74],
  "Gill Sans": [0.5, 0.66],
  "Helvetica Neue": [0.57, 0.7],
  "Hoefler Text": [0.5, 0.72],
  Impact: [0.5, 0.55],
  Optima: [0.53, 0.68],
  Palatino: [0.53, 0.72],
  Rockwell: [0.55, 0.7],
}

/** How wide a text is about, as a part of the font's size. */
export function widthOf(text, font) {
  const [small, large] = FONTS[font]
  return [...text].reduce((sum, letter) => {
    if (letter === " ") return sum + 0.28
    if (/[ilj.,:;'’!|]/.test(letter)) return sum + small * 0.55
    if (/[mwMW&]/.test(letter)) return sum + large * 1.25
    return sum + (/[A-Z0-9]/.test(letter) ? large : small)
  }, 0)
}

/** The words of a text in at most `most` lines whose longest is as short as it can be. */
export function lines(text, font, most) {
  const words = text.split(" ")
  let best = [text]
  let bestWidth = widthOf(text, font)
  const from = (at, made) => {
    if (at === words.length) {
      const widest = Math.max(...made.map((line) => widthOf(line, font)))
      if (widest < bestWidth - 0.01) {
        best = made
        bestWidth = widest
      }
      return
    }
    if (made.length === most) return
    for (let end = at + 1; end <= words.length; end += 1)
      from(end, [...made, words.slice(at, end).join(" ")])
  }
  from(0, [])
  return best
}

/**
 * A text that fills a box: as large as the box lets it be. `at` says where its lines begin
 * ("start", "middle", "end"), `sit` whether it hangs from the top or stands on the bottom.
 */
export function block(text, box) {
  const { x, y, width, height, font, fill, weight = 400, most = 4 } = box
  const { at = "start", sit = "top", spacing = 0, largest = 999 } = box
  const leading = box.leading ?? 1.06
  const made = lines(text, font, most)
  const widest = Math.max(
    ...made.map((line) => widthOf(line, font) + spacing * line.length),
  )
  const size = Math.min(
    (width * 0.93) / widest,
    height / (made.length * leading),
    largest,
  )
  const left = { start: x, middle: x + width / 2, end: x + width }[at]
  const top = sit === "top" ? y : y + height - made.length * size * leading
  return made
    .map((line, n) => {
      const baseline = top + size * (0.82 + n * leading)
      return `<text x="${left.toFixed(1)}" y="${baseline.toFixed(1)}" font-family="${font}" font-weight="${weight}" font-size="${size.toFixed(1)}" letter-spacing="${(spacing * size).toFixed(1)}" text-anchor="${at}" fill="${fill}" fill-opacity="${box.opacity ?? 1}">${xml(line)}</text>`
    })
    .join("\n")
}

// --- Shapes ------------------------------------------------------------------------------------

/** A gradient from the top down, or along `turn` ("x1 y1 x2 y2", from 0 to 1). */
export function gradient(id, colours, turn = "0 0 0 1") {
  const [x1, y1, x2, y2] = turn.split(" ")
  const stops = colours.map(
    (colour, n) =>
      `<stop offset="${(n / (colours.length - 1)).toFixed(3)}" stop-color="${colour}"/>`,
  )
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.join("")}</linearGradient>`
}

/** Light that fades from its middle. */
export const glow = (id, colour, strength = 1) =>
  `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${colour}" stop-opacity="${strength}"/><stop offset="0.45" stop-color="${colour}" stop-opacity="${(strength * 0.4).toFixed(2)}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`

export const rect = (x, y, w, h, fill, more = "") =>
  `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" ${more}/>`

export const circle = (x, y, r, fill, more = "") =>
  `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" ${more}/>`

/** A ridge of hills from the left to the right edge, filled down to the bottom. */
export function ridge(next, w, h, level, rough, fill) {
  const phase = next() * 9
  const points = Array.from({ length: 15 }, (_, n) => {
    const wave =
      Math.sin(phase + n * 0.7) * 0.6 + Math.sin(phase + n * 1.9) * 0.4
    return [(n / 14) * w, level + (wave + (next() - 0.5) * 0.7) * rough]
  })
  const at = (numbers) => numbers.map((v) => v.toFixed(1)).join(" ")
  const curves = points.slice(1).map(([x, y], n) => {
    const [fromX, fromY] = points[n]
    const mid = (fromX + x) / 2
    return `C${at([mid, fromY, mid, y, x, y])}`
  })
  return `<path d="M0 ${h} L${at(points[0])} ${curves.join(" ")} L${w} ${h} Z" fill="${fill}"/>`
}

/** A leaf that grows from a point. */
export function leaf(x, y, long, turn, fill, more = "") {
  const side = (long * 0.28).toFixed(1)
  const low = (-long * 0.3).toFixed(1)
  const high = (-long * 0.75).toFixed(1)
  return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})" d="M0 0 C${side} ${low} ${side} ${high} 0 ${(-long).toFixed(1)} C-${side} ${high} -${side} ${low} 0 0 Z" fill="${fill}" ${more}/>`
}

// --- Scenes like photographs --------------------------------------------------------------------

/** Soft noise from 0 to 1 that repeats for the same seed. */
function noise(seed) {
  const at = (x, y) => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
  }
  const ease = (t) => t * t * (3 - 2 * t)
  const soft = (x, y) => {
    const [left, top] = [Math.floor(x), Math.floor(y)]
    const [a, b] = [ease(x - left), ease(y - top)]
    const upper = at(left, top) * (1 - a) + at(left + 1, top) * a
    const lower = at(left, top + 1) * (1 - a) + at(left + 1, top + 1) * a
    return upper * (1 - b) + lower * b
  }
  // Four sizes of it over each other look like clouds and rock.
  return (x, y) =>
    soft(x, y) * 0.53 +
    soft(x * 2.1, y * 2.1) * 0.27 +
    soft(x * 4.3, y * 4.3) * 0.13 +
    soft(x * 8.7, y * 8.7) * 0.07
}

const parts = (hex) =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))
const mix = (a, b, t) => a.map((v, n) => v + (b[n] - v) * t)

/**
 * A picture of `width` by `height` that looks taken, not drawn: "peaks" in haze, "water" under a
 * low sun, or "woods" in fog, in the colours [sky above, sky below, light, dark].
 */
export function photo(kind, width, height, colours, next) {
  const [high, low, light, dark] = colours.map(parts)
  const rough = noise(Math.floor(next() * 1e9))
  const grain = noise(Math.floor(next() * 1e9))
  const sun = [0.25 + next() * 0.5, kind === "water" ? 0.46 : 0.3]
  const trunks = Array.from({ length: 26 }, () => [next(), next(), next()])
  const pixel = (u, v) => {
    const cloud = rough(u * 3 + 5, v * 7)
    let colour = mix(high, low, Math.min(1, v * 1.7))
    colour = mix(colour, light, Math.max(0, cloud - 0.5) * 1.3 * (1 - v))
    const far = Math.hypot((u - sun[0]) * 1.1, (v - sun[1]) * 1.5)
    colour = mix(colour, light, Math.max(0, 1 - far * 2.6) ** 2)
    if (far < 0.045) colour = mix(light, [255, 255, 250], 0.7)
    if (kind === "peaks") {
      for (let row = 0; row < 5; row += 1) {
        const top =
          0.42 +
          row * 0.12 -
          rough(u * (2 + row) + row * 17, row * 3.3) * (0.34 - row * 0.03)
        if (v > top)
          colour = mix(
            mix(low, dark, 0.25 + row * 0.18),
            low,
            Math.max(0, 0.5 - (v - top) * 2.2) * (1 - row * 0.16),
          )
      }
    }
    if (kind === "water" && v > 0.52) {
      const deep = (v - 0.52) / 0.48
      const wave = rough(u * (9 - deep * 5) + 3, 40 * deep ** 0.6 * 2)
      colour = mix(
        mix(low, dark, 0.35 + deep * 0.6),
        light,
        Math.max(0, wave - 0.5) *
          1.6 *
          Math.max(0.1, 1 - Math.abs(u - sun[0]) * (3.4 - deep * 2)),
      )
    }
    if (kind === "woods") {
      for (const [x, near, lean] of [...trunks].sort((a, b) => a[1] - b[1])) {
        const middle =
          x +
          (v - 0.5) * (lean - 0.5) * 0.09 +
          (rough(x * 50, v * 9) - 0.5) * 0.02
        if (Math.abs(u - middle) < 0.006 + near * 0.026)
          colour = mix(mix(low, light, 0.3), dark, 0.2 + near * 0.8)
      }
      if (v > 0.8)
        colour = mix(
          colour,
          dark,
          Math.min(1, (v - 0.8) * 4 + rough(u * 12, v * 12) * 0.4),
        )
    }
    return mix(colour, [0, 0, 0], (grain(u * 190, v * 190) - 0.5) * 0.16)
  }
  const [w, h] = [Math.round(width / 3), Math.round(height / 3)]
  const rgb = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1)
      pixel(x / w, y / h).forEach((v, n) => {
        rgb[(y * w + x) * 3 + n] = Math.max(0, Math.min(255, Math.round(v)))
      })
  return `<image x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${png(w, h, rgb).toString("base64")}"/>`
}
