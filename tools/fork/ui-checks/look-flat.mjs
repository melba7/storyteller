// The flat covers of look.sh's made-up library (see README.md): loud type, quiet paper, tiles, rings,
// waves, rays and single letters, and how words are set on any cover. look-covers.mjs has the ones
// that look like pictures.
import { block, circle, leaf, rect, ridge } from "./look-draw.mjs"

/** Of the light and the dark ink of a cover, the one that can be read on a colour. */
export function ink(ground, light, dark) {
  const [r, g, b] = [1, 3, 5].map((at) =>
    Number.parseInt(ground.slice(at, at + 2), 16),
  )
  return r * 0.3 + g * 0.59 + b * 0.11 > 150 ? dark : light
}

/** Words at the top and the name at the bottom, which is how most covers are set. */
export function words({ title, by, line, w, h, next }, box) {
  const side = w * 0.08
  const wide = w - side * 2
  const at = box.at ?? "start"
  const low = box.low ?? h * 0.34
  const parts = [
    block(title, {
      x: side,
      y: box.top ?? h * 0.08,
      width: wide,
      height: low,
      most: w === h ? 3 : 4,
      weight: 700,
      at,
      ...box,
    }),
    by &&
      block(by, {
        x: side,
        y: h * 0.86,
        width: wide,
        height: h * 0.075,
        most: 1,
        largest: w * 0.052,
        font: box.small ?? box.font,
        weight: 500,
        fill: box.name ?? box.fill,
        at,
        sit: "bottom",
      }),
  ]
  // A line of small capitals under a book's title, as "A novel". Not every book has one.
  if (line && next() > 0.4)
    parts.push(
      block(line.toUpperCase(), {
        x: side,
        y: h * 0.8,
        width: wide,
        height: h * 0.04,
        most: 1,
        largest: w * 0.03,
        spacing: 0.16,
        font: box.small ?? box.font,
        weight: 500,
        fill: box.name ?? box.fill,
        at,
        sit: "bottom",
        opacity: 0.85,
      }),
    )
  return parts.filter(Boolean).join("\n")
}

export const FLAT = {
  loud([ground, , shape, second, light, dark], given) {
    const { w, h, title, next } = given
    const upper = { ...given, line: undefined, title: title.toUpperCase() }
    const name = ink(ground, light, dark)
    return `${rect(0, 0, w, h, ground)}${rect(0, h * 0.83, w, h * 0.17, second)}
${words(upper, { font: next() > 0.5 ? "Impact" : "DIN Condensed", fill: next() > 0.35 ? name : shape, low: h * 0.7, top: h * 0.06, leading: 1, most: 6, small: "Avenir Next", name: ink(second, light, dark) })}`
  },

  paper([, , shape, second, , dark], given) {
    const { w, h, next } = given
    const middle = [w / 2, h * 0.64]
    const size = w * 0.17
    const marks = [
      circle(...middle, size, second),
      `${circle(...middle, size, second)}${circle(middle[0] + size * 0.42, middle[1] - size * 0.2, size * 0.92, "#f6f1e6")}`,
      [0, 60, 120, 180, 240, 300]
        .map((turn) =>
          leaf(...middle, size * 1.1, turn, second, 'fill-opacity="0.9"'),
        )
        .join(""),
      `${rect(middle[0] - size, middle[1] - size * 0.2, size * 2, size * 1.1, second)}<path d="M${middle[0] - size * 1.3} ${middle[1] - size * 0.2} L${middle[0]} ${middle[1] - size * 1.2} L${middle[0] + size * 1.3} ${middle[1] - size * 0.2} Z" fill="${shape}"/>`,
    ]
    return `${rect(0, 0, w, h, "#f6f1e6")}${rect(w * 0.045, w * 0.045, w * 0.91, h - w * 0.09, "none", `stroke="${dark}" stroke-width="${(w * 0.004).toFixed(1)}"`)}
${marks[Math.floor(next() * marks.length)]}
${words(given, { font: given.font, fill: dark, at: "middle", top: h * 0.11, low: h * 0.28, weight: 400 })}`
  },

  tiles([ground, below, shape, second, light, dark], given) {
    const { w, h, next } = given
    const across = 4
    const size = w / across
    const down = Math.floor((h * 0.68) / size)
    const colours = [ground, below, shape, second, dark]
    const pick = () => colours[Math.floor(next() * colours.length)]
    const made = []
    for (let y = 0; y < down; y += 1)
      for (let x = 0; x < across; x += 1) {
        const [left, top] = [x * size, h - (down - y) * size]
        made.push(rect(left, top, size + 1, size + 1, pick()))
        const turn = Math.floor(next() * 4) * 90
        made.push(
          `<g transform="rotate(${turn} ${left + size / 2} ${top + size / 2})">${next() > 0.4 ? `<path d="M${left} ${top} h${size} a${size} ${size} 0 0 1 -${size} ${size} Z" fill="${pick()}"/>` : circle(left + size / 2, top + size / 2, size * 0.34, pick())}</g>`,
        )
      }
    return `${rect(0, 0, w, h, light)}${made.join("")}
${block(given.title, { x: w * 0.07, y: h * 0.045, width: w * 0.86, height: h - down * size - h * 0.13, font: given.font, weight: 800, fill: dark, most: 3 })}
${given.by ? block(given.by, { x: w * 0.07, y: h - down * size - h * 0.07, width: w * 0.86, height: h * 0.045, font: given.font, weight: 500, fill: dark, most: 1, largest: w * 0.042 }) : ""}`
  },

  rings([ground, below, shape, second, light, dark], given) {
    const { w, h, next } = given
    const middle = [w * (0.3 + next() * 0.4), h * 0.66]
    const colours = [below, shape, second, ground]
    const rings = Array.from({ length: 8 }, (_, n) =>
      circle(...middle, w * (0.4 - n * 0.05), colours[n % 4]),
    )
    return `${rect(0, 0, w, h, ground)}${rings.join("")}
${words({ ...given, line: undefined, by: undefined }, { font: given.font, fill: ink(ground, light, dark), weight: 800, low: h * 0.18, top: h * 0.045 })}`
  },

  waves([ground, below, shape, second, light, dark], given) {
    const { w, h, next } = given
    const colours = [below, shape, second, dark]
    const rows = Array.from({ length: 8 }, (_, n) =>
      ridge(next, w, h, h * (0.42 + n * 0.057), h * 0.025, colours[n % 4]),
    )
    return `${rect(0, 0, w, h, ground)}${circle(w * 0.74, h * 0.38, w * 0.13, second)}${rows.join("")}
${words(given, { font: given.font, fill: ink(ground, light, dark), name: ink(colours[3], light, dark), low: h * 0.26, top: h * 0.06 })}`
  },

  rays([ground, below, shape, second, , dark], given) {
    const { w, h } = given
    const middle = [w / 2, h * 0.7]
    const rays = Array.from({ length: 18 }, (_, n) => {
      const turn = (from) => {
        const angle = ((n * 2 + from) / 36) * Math.PI * 2
        return `${(middle[0] + Math.cos(angle) * h * 1.2).toFixed(1)} ${(middle[1] + Math.sin(angle) * h * 1.2).toFixed(1)}`
      }
      return `<path d="M${middle.join(" ")} L${turn(0)} L${turn(1)} Z" fill="${below}"/>`
    })
    return `${rect(0, 0, w, h, ground)}${rays.join("")}${circle(...middle, w * 0.24, second)}${circle(...middle, w * 0.17, shape)}
${rect(0, 0, w, h * 0.4, dark)}
${block(given.title, { x: w * 0.08, y: h * 0.05, width: w * 0.84, height: h * 0.24, font: given.font, weight: 700, fill: "#fff8e7", at: "middle", most: 3 })}
${given.by ? block(given.by, { x: w * 0.08, y: h * 0.32, width: w * 0.84, height: h * 0.05, font: given.font, fill: shape, at: "middle", most: 1, largest: w * 0.045 }) : ""}`
  },

  letter([ground, below, , second, light, dark], given) {
    const { w, h, title } = given
    return `${rect(0, 0, w, h, ground)}<path d="M0 ${h} L${w} ${h * 0.35} L${w} ${h} Z" fill="${below}"/>
<text x="${w * 0.5}" y="${h * 0.5 + w * 0.34}" font-family="${given.font}" font-weight="800" font-size="${w * 0.98}" text-anchor="middle" fill="${second}" fill-opacity="0.5">${title.replace(/^(The|A|An) /, "")[0].toUpperCase()}</text>
${words(given, { font: given.font, fill: ink(ground, light, dark), name: ink(below, light, dark), weight: 700, low: h * 0.3 })}`
  },
}
