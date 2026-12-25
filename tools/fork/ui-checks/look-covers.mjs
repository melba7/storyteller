// The covers of look.sh's made-up books and shows (see README.md). A design is judged by how it
// looks with real covers in it, so these differ as covers do: scenes that look taken, flat shapes,
// loud type, quiet paper, dark ones and bright ones. Nothing is copied from anywhere, and none of
// it is ever committed as a picture: look-draw.mjs draws it at run time.
import {
  block,
  chance,
  circle,
  glow,
  gradient,
  leaf,
  photo,
  rect,
  ridge,
} from "./look-draw.mjs"
import { FLAT, ink, words } from "./look-flat.mjs"

/** The colours of a cover: [ground, ground below, shape, second shape, light, dark]. */
export const PALETTES = {
  dusk: ["#1b2a4a", "#e8785a", "#ffd9a0", "#7a3b5d", "#fff3e0", "#0d1526"],
  sea: ["#0f4c5c", "#5fa8b8", "#f2e8cf", "#e36414", "#f7fbf9", "#08262e"],
  moss: ["#30402b", "#a3b18a", "#e9edc9", "#bc6c25", "#fefae0", "#141c11"],
  rust: ["#b23a2e", "#e9b872", "#fcefd7", "#28262c", "#fff8ec", "#3b120d"],
  plum: ["#3c1642", "#b084cc", "#f7c6d9", "#ff6b6b", "#fdf4ff", "#170a1c"],
  lemon: ["#ffd60a", "#ffb703", "#1d3557", "#e63946", "#fffdf0", "#171717"],
  ice: ["#dfeaf2", "#9cbcd3", "#274c77", "#d62839", "#ffffff", "#12263a"],
  clay: ["#e6ccb2", "#b08968", "#5b3a29", "#386641", "#fffaf3", "#2b1a12"],
  mint: ["#c7f0db", "#5bc0a6", "#14213d", "#ff7f51", "#ffffff", "#0b2b26"],
  ink: ["#14141b", "#33334a", "#f4f1de", "#e07a5f", "#ffffff", "#050508"],
  rose: ["#f7d6d9", "#e58a9b", "#6d213c", "#2f6690", "#fffafa", "#33101d"],
  cobalt: ["#1a3fd6", "#5e8bff", "#ffe45e", "#ff5d8f", "#f6f8ff", "#0a1450"],
  sand: ["#f5efe2", "#ddcfb3", "#2f3e46", "#ca6702", "#ffffff", "#1f1a14"],
  coral: ["#ff6f59", "#ffb199", "#254441", "#ffe8d6", "#fff7f2", "#3c1410"],
  night: ["#0b1030", "#2a2f6b", "#f5d76e", "#8ecae6", "#f3f5ff", "#03051a"],
  grass: ["#4f9d4a", "#b7e08a", "#fdfbe8", "#22577a", "#ffffff", "#153513"],
}

/** A picture that looks taken, darker where the words are. */
const taken = (kind) => (c, given) => {
  const { w, h, next } = given
  const [high, low, shape, , light, dark] = c
  return `<defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark}" stop-opacity="0.62"/><stop offset="0.45" stop-color="${dark}" stop-opacity="0.05"/><stop offset="0.7" stop-color="${dark}" stop-opacity="0.1"/><stop offset="1" stop-color="${dark}" stop-opacity="0.72"/></linearGradient></defs>
${photo(kind, w, h, [high, low, shape, dark], next)}
${rect(0, 0, w, h, "url(#d)")}
${words(given, { font: given.font, fill: light, at: next() > 0.5 ? "middle" : "start" })}`
}

const STYLES = {
  ...FLAT,
  peaks: taken("peaks"),
  water: taken("water"),
  woods: taken("woods"),

  stars([ground, below, shape, , light, dark], given) {
    const { w, h, next } = given
    const stars = Array.from({ length: 130 }, () =>
      circle(
        next() * w,
        next() * h * 0.8,
        w * (0.0012 + next() ** 6 * 0.007),
        "#ffffff",
        `fill-opacity="${(0.3 + next() * 0.7).toFixed(2)}"`,
      ),
    )
    const moon = [w * (0.25 + next() * 0.5), h * 0.55]
    return `<defs>${gradient("a", [dark, ground, below])}${glow("m", shape, 0.7)}</defs>${rect(0, 0, w, h, "url(#a)")}${stars.join("")}
${circle(...moon, w * 0.42, "url(#m)")}${circle(...moon, w * 0.13, shape)}
${ridge(next, w, h, h * 0.8, h * 0.05, dark)}${ridge(next, w, h, h * 0.88, h * 0.03, "#000000")}
${words(given, { font: given.font, fill: light, at: "middle", weight: 400 })}`
  },

  leaves([ground, below, shape, second, light, dark], given) {
    const { w, h, next } = given
    const fill = ink(ground, light, dark)
    const grown = Array.from({ length: 34 }, (_, n) => {
      const left = n % 2 === 0
      const colour = [below, second, shape][Math.floor(next() * 3)]
      return leaf(
        left ? next() * w * 0.2 - w * 0.04 : w - next() * w * 0.2 + w * 0.04,
        h * (0.12 + next()),
        w * (0.14 + next() * 0.24),
        (left ? 1 : -1) * (15 + next() * 75),
        colour,
        `fill-opacity="${(0.65 + next() * 0.35).toFixed(2)}"`,
      )
    })
    return `${rect(0, 0, w, h, ground)}${grown.join("")}${rect(w * 0.14, h * 0.2, w * 0.72, h * 0.52, ground, 'fill-opacity="0.86"')}
${block(given.title, { x: w * 0.17, y: h * 0.24, width: w * 0.66, height: h * 0.32, font: given.font, weight: 500, fill, at: "middle", most: 4 })}
${given.by ? block(given.by, { x: w * 0.17, y: h * 0.61, width: w * 0.66, height: h * 0.07, font: given.font, fill, at: "middle", most: 1, largest: w * 0.045 }) : ""}`
  },

  city([ground, below, shape, , light, dark], given) {
    const { w, h, next } = given
    const houses = [0.5, 0.75, 1].map((near) => {
      const made = []
      for (let x = -w * 0.02; x < w;) {
        const wide = w * (0.06 + next() * 0.09)
        const top = h * (0.5 + near * 0.12 + next() * 0.2)
        made.push(
          rect(x, top, wide, h - top, dark, `fill-opacity="${near * 0.9}"`),
        )
        if (near === 1)
          for (let y = top + w * 0.025; y < h * 0.98; y += w * 0.035)
            for (
              let at = x + w * 0.012;
              at < x + wide - w * 0.018;
              at += w * 0.026
            )
              if (next() > 0.55)
                made.push(
                  rect(
                    at,
                    y,
                    w * 0.011,
                    w * 0.017,
                    shape,
                    `fill-opacity="${(0.5 + next() * 0.5).toFixed(2)}"`,
                  ),
                )
        x += wide * 1.04
      }
      return made.join("")
    })
    return `<defs>${gradient("a", [ground, below, shape])}</defs>${rect(0, 0, w, h, "url(#a)")}${circle(w * 0.7, h * 0.44, w * 0.12, light, 'fill-opacity="0.85"')}${houses.join("")}${rect(0, h * 0.78, w, h * 0.22, dark, 'fill-opacity="0.78"')}
${words(given, { font: given.font, fill: light, low: h * 0.3 })}`
  },

  lights([, below, shape, second, light, dark], given) {
    const { w, h, next } = given
    const colours = [shape, second, below, light]
    const blurs = colours
      .map((colour, n) => glow(`g${n}`, colour, 0.75))
      .join("")
    const spots = Array.from({ length: 46 }, () => {
      const r = w * (0.02 + next() ** 2 * 0.13)
      return circle(
        next() * w,
        h * (0.25 + next() * 0.7),
        r,
        next() > 0.5
          ? `url(#g${Math.floor(next() * 4)})`
          : colours[Math.floor(next() * 4)],
        `fill-opacity="${(0.12 + next() * 0.4).toFixed(2)}"`,
      )
    })
    return `<defs>${gradient("a", [dark, second, dark])}${blurs}</defs>${rect(0, 0, w, h, "url(#a)")}${spots.join("")}
${words(given, { font: given.font, fill: "#ffffff" })}`
  },
}

export const LOOKS = Object.keys(STYLES)

/** One cover as an SVG text. The same title always gets the same cover. */
export function coverSvg({
  title,
  by,
  line,
  look,
  colours,
  font,
  width,
  height,
}) {
  const given = {
    title,
    by,
    line,
    font,
    w: width,
    h: height,
    next: chance(`${title} ${look}`),
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
${STYLES[look](PALETTES[colours], given)}
</svg>
`
}
