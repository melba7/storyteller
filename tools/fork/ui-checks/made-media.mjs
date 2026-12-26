// The pictures and the sound of the picture tour's made-up books and podcasts (see README.md in
// this folder). They are made at run time, on the Mac, and never committed.
import { deflateSync } from "node:zlib"

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** A picture as a PNG, from its red, green and blue bytes. */
export function png(width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++)
    rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3)
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

/** A cover as a PNG: a colour that darkens downward, a light frame and two bars for a title. */
export function cover(width, height, [r, g, b]) {
  const rgb = Buffer.alloc(width * height * 3)
  const frame = Math.round(width * 0.05)
  for (let y = 0; y < height; y++) {
    const shade = 1 - (y / height) * 0.55
    for (let x = 0; x < width; x++) {
      const edge = Math.min(x, y, width - 1 - x, height - 1 - y)
      const bar =
        x > width * 0.18 &&
        x < width * 0.82 &&
        ((y > height * 0.2 && y < height * 0.25) ||
          (y > height * 0.29 && y < height * 0.32))
      const light = (edge > frame && edge < frame + width * 0.012) || bar
      const at = (y * width + x) * 3
      rgb[at] = light ? 245 : Math.round(r * shade)
      rgb[at + 1] = light ? 240 : Math.round(g * shade)
      rgb[at + 2] = light ? 230 : Math.round(b * shade)
    }
  }
  return png(width, height, rgb)
}

/** An empty WAV file for this many samples of one voice, 16 bits each: silence until it is filled. */
export function wav(samples, rate) {
  const data = Buffer.alloc(44 + samples * 2)
  data.write("RIFF", 0, "latin1")
  data.writeUInt32LE(36 + samples * 2, 4)
  data.write("WAVEfmt ", 8, "latin1")
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(rate, 24)
  data.writeUInt32LE(rate * 2, 28)
  data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34)
  data.write("data", 36, "latin1")
  data.writeUInt32LE(samples * 2, 40)
  return data
}

const SAMPLE_RATE = 22050

/** A quiet tone for every `step` seconds, with a gap after each, so they can be told apart. */
export function tones(steps, step) {
  const samples = steps * step * SAMPLE_RATE
  const data = wav(samples, SAMPLE_RATE)
  for (let n = 0; n < samples; n++) {
    const time = n / SAMPLE_RATE
    const loud = time % step < step - 0.4
    const pitch = 180 + (Math.floor(time / step) % 5) * 30
    data.writeInt16LE(
      loud ? Math.round(Math.sin(2 * Math.PI * pitch * time) * 2000) : 0,
      44 + n * 2,
    )
  }
  return data
}
