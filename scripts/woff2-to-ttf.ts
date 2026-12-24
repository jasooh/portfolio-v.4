// ONE-OFF DEVELOPER TOOL. Not part of the build, the tests or CI, and nothing imports it.
// It was run once, by hand, to make src/app/og-fonts/LeagueGothic-Regular.ttf, and is kept only so that
// file can be made again the same way. It has no tests of its own; the result was checked by rendering it
// in Chromium next to the WOFF2 (pixel-identical) and is used by tests/unit/og.test.ts.
// Simpler alternative, if Justin agrees to a download: take the static LeagueGothic-Regular.ttf from the
// upstream project (github.com/theleagueof/league-gothic, OFL) and delete this script.
//
// Turns a WOFF2 font into a plain TrueType file, with no new packages (Node's own Brotli).
// Used once to make src/app/og-fonts/LeagueGothic-Regular.ttf from the Latin League Gothic file that
// next/font downloads (the preview images' renderer reads TTF, OTF or WOFF, not WOFF2):
//   node --import=tsx/esm scripts/woff2-to-ttf.ts <in.woff2> <out.ttf> --static
// Follows the W3C WOFF2 spec, including the transformed glyf, loca and hmtx tables. Glyphs, metrics and
// names are copied as they are. `--static` also drops the width axis tables (fvar, gvar, HVAR, STAT,
// avar, MVAR, cvar), leaving the font's default, normal width: the renderer cannot read the axis tables.
import { readFileSync, writeFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'

const TAGS = (
  'cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX ' +
  'vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat ' +
  'fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'
).match(/.{4}\s?/g)!.map((t) => t.slice(0, 4))

class Reader {
  pos = 0
  constructor(readonly buf: Buffer) {}
  u8() { return this.buf.readUInt8(this.pos++) }
  u16() { const v = this.buf.readUInt16BE(this.pos); this.pos += 2; return v }
  i16() { const v = this.buf.readInt16BE(this.pos); this.pos += 2; return v }
  u32() { const v = this.buf.readUInt32BE(this.pos); this.pos += 4; return v }
  bytes(n: number) { const v = this.buf.subarray(this.pos, this.pos + n); this.pos += n; return v }
  base128() {
    let v = 0
    for (let i = 0; i < 5; i++) {
      const b = this.u8()
      v = v * 128 + (b & 0x7f)
      if (!(b & 0x80)) return v
    }
    throw new Error('bad UIntBase128')
  }
  u255() {
    const c = this.u8()
    if (c === 253) return this.u16()
    if (c === 255) return this.u8() + 253
    if (c === 254) return this.u8() + 506
    return c
  }
}

type Entry = { tag: string; transform: number; origLength: number; length: number; data?: Buffer }

function decodeGlyf(data: Buffer) {
  const r = new Reader(data)
  r.u16() // reserved
  const optionFlags = r.u16()
  const numGlyphs = r.u16()
  const indexFormat = r.u16()
  const sizes = Array.from({ length: 7 }, () => r.u32())
  const streams: Reader[] = []
  for (const s of sizes) streams.push(new Reader(r.bytes(s)))
  const [nContour, nPoints, flagS, glyphS, compS, bboxS, instrS] = streams
  const bitmapLen = 4 * Math.floor((numGlyphs + 31) / 32)
  const bboxBitmap = bboxS.bytes(bitmapLen)
  const overlap = optionFlags & 1 ? r.bytes((numGlyphs + 7) >> 3) : null
  const hasBox = (i: number) => (bboxBitmap[i >> 3] & (0x80 >> (i & 7))) !== 0

  const glyphs: Buffer[] = []
  const xMins: number[] = []
  for (let g = 0; g < numGlyphs; g++) {
    const nc = nContour.i16()
    if (nc === 0) {
      if (hasBox(g)) throw new Error('empty glyph with a box')
      glyphs.push(Buffer.alloc(0))
      xMins.push(0)
      continue
    }
    if (nc === -1) {
      // Composite: copy the component records as they are.
      const start = compS.pos
      let haveInstr = false
      for (let more = true; more; ) {
        const flags = compS.u16()
        compS.u16()
        compS.pos += flags & 0x0001 ? 4 : 2
        if (flags & 0x0008) compS.pos += 2
        else if (flags & 0x0040) compS.pos += 4
        else if (flags & 0x0080) compS.pos += 8
        if (flags & 0x0100) haveInstr = true
        more = (flags & 0x0020) !== 0
      }
      const comp = compS.buf.subarray(start, compS.pos)
      const box = [bboxS.i16(), bboxS.i16(), bboxS.i16(), bboxS.i16()]
      const parts = [Buffer.alloc(10)]
      parts[0].writeInt16BE(-1, 0)
      box.forEach((v, i) => parts[0].writeInt16BE(v, 2 + i * 2))
      parts.push(comp)
      if (haveInstr) {
        const n = glyphS.u255()
        const len = Buffer.alloc(2)
        len.writeUInt16BE(n)
        parts.push(len, instrS.bytes(n))
      }
      glyphs.push(Buffer.concat(parts))
      xMins.push(box[0])
      continue
    }
    // Simple glyph.
    const ends: number[] = []
    let total = 0
    for (let c = 0; c < nc; c++) {
      total += nPoints.u255()
      ends.push(total - 1)
    }
    const pts: { x: number; y: number; on: boolean }[] = []
    let x = 0
    let y = 0
    const sign = (flag: number, v: number) => (flag & 1 ? v : -v)
    for (let i = 0; i < total; i++) {
      let flag = flagS.u8()
      const on = !(flag >> 7)
      flag &= 0x7f
      let dx: number
      let dy: number
      if (flag < 10) {
        dx = 0
        dy = sign(flag, ((flag & 14) << 7) + glyphS.u8())
      } else if (flag < 20) {
        dx = sign(flag, (((flag - 10) & 14) << 7) + glyphS.u8())
        dy = 0
      } else if (flag < 84) {
        const b0 = flag - 20
        const b1 = glyphS.u8()
        dx = sign(flag, 1 + (b0 & 0x30) + (b1 >> 4))
        dy = sign(flag >> 1, 1 + ((b0 & 0x0c) << 2) + (b1 & 0x0f))
      } else if (flag < 120) {
        const b0 = flag - 84
        const a = glyphS.u8()
        const b = glyphS.u8()
        dx = sign(flag, 1 + (Math.floor(b0 / 12) << 8) + a)
        dy = sign(flag >> 1, 1 + (((b0 % 12) >> 2) << 8) + b)
      } else if (flag < 124) {
        const a = glyphS.u8()
        const b2 = glyphS.u8()
        const c = glyphS.u8()
        dx = sign(flag, (a << 4) + (b2 >> 4))
        dy = sign(flag >> 1, ((b2 & 0x0f) << 8) + c)
      } else {
        const a = glyphS.u8(), b = glyphS.u8(), c = glyphS.u8(), d = glyphS.u8()
        dx = sign(flag, (a << 8) + b)
        dy = sign(flag >> 1, (c << 8) + d)
      }
      x += dx
      y += dy
      pts.push({ x, y, on })
    }
    const instrLen = glyphS.u255()
    const instr = instrS.bytes(instrLen)
    const box = hasBox(g)
      ? [bboxS.i16(), bboxS.i16(), bboxS.i16(), bboxS.i16()]
      : [
          Math.min(...pts.map((p) => p.x)),
          Math.min(...pts.map((p) => p.y)),
          Math.max(...pts.map((p) => p.x)),
          Math.max(...pts.map((p) => p.y)),
        ]
    // Plain encoding: one flag per point, every coordinate a 16-bit delta.
    const out = Buffer.alloc(10 + nc * 2 + 2 + instrLen + total + total * 4)
    let o = 0
    o = out.writeInt16BE(nc, o)
    for (const v of box) o = out.writeInt16BE(v, o)
    for (const e of ends) o = out.writeUInt16BE(e, o)
    o = out.writeUInt16BE(instrLen, o)
    instr.copy(out, o)
    o += instrLen
    const overlapBit = overlap && overlap[g >> 3] & (0x80 >> (g & 7)) ? 0x40 : 0
    pts.forEach((p, i) => (o = out.writeUInt8((p.on ? 1 : 0) | (i === 0 ? overlapBit : 0), o)))
    let px = 0
    for (const p of pts) { o = out.writeInt16BE(p.x - px, o); px = p.x }
    let py = 0
    for (const p of pts) { o = out.writeInt16BE(p.y - py, o); py = p.y }
    glyphs.push(out)
    xMins.push(box[0])
  }

  // Lay the glyphs out (4-byte aligned) and build loca.
  const offsets: number[] = [0]
  const padded = glyphs.map((gl) => {
    const p = Buffer.alloc((gl.length + 3) & ~3)
    gl.copy(p)
    offsets.push(offsets[offsets.length - 1] + p.length)
    return p
  })
  const glyf = Buffer.concat(padded)
  const loca = Buffer.alloc(offsets.length * (indexFormat ? 4 : 2))
  offsets.forEach((v, i) => (indexFormat ? loca.writeUInt32BE(v, i * 4) : loca.writeUInt16BE(v / 2, i * 2)))
  return { glyf, loca, xMins, numGlyphs }
}

function decodeHmtx(data: Buffer, numHMetrics: number, numGlyphs: number, xMins: number[]) {
  const r = new Reader(data)
  const flags = r.u8()
  const adv = Array.from({ length: numHMetrics }, () => r.u16())
  const lsb = Array.from({ length: numHMetrics }, (_, i) => (flags & 1 ? xMins[i] : r.i16()))
  const rest = Array.from({ length: numGlyphs - numHMetrics }, (_, i) => (flags & 2 ? xMins[numHMetrics + i] : r.i16()))
  const out = Buffer.alloc(numHMetrics * 4 + rest.length * 2)
  let o = 0
  for (let i = 0; i < numHMetrics; i++) { o = out.writeUInt16BE(adv[i], o); o = out.writeInt16BE(lsb[i], o) }
  for (const v of rest) o = out.writeInt16BE(v, o)
  return out
}

function checksum(buf: Buffer) {
  const p = Buffer.alloc((buf.length + 3) & ~3)
  buf.copy(p)
  let sum = 0
  for (let i = 0; i < p.length; i += 4) sum = (sum + p.readUInt32BE(i)) >>> 0
  return sum
}

const AXIS_TABLES = new Set(['fvar', 'gvar', 'HVAR', 'VVAR', 'MVAR', 'STAT', 'avar', 'cvar'])

export function woff2ToTtf(input: Buffer, { static: fixed = false } = {}): Buffer {
  const r = new Reader(input)
  if (r.u32() !== 0x774f4632) throw new Error('not a WOFF2 file')
  const flavor = r.u32()
  r.u32() // length
  const numTables = r.u16()
  r.u16()
  r.u32() // totalSfntSize
  const compressedSize = r.u32()
  r.pos += 4 + 20 // versions, meta and private blocks
  if (flavor === 0x74746366) throw new Error('font collections are not supported')
  const entries: Entry[] = []
  for (let i = 0; i < numTables; i++) {
    const flags = r.u8()
    const tag = (flags & 0x3f) === 63 ? r.bytes(4).toString('latin1') : TAGS[flags & 0x3f]
    const transform = flags >> 6
    const origLength = r.base128()
    const transformed = tag === 'glyf' || tag === 'loca' ? transform === 0 : transform !== 0
    entries.push({ tag, transform, origLength, length: transformed ? r.base128() : origLength })
  }
  const stream = brotliDecompressSync(r.bytes(compressedSize))
  let pos = 0
  for (const e of entries) {
    e.data = stream.subarray(pos, pos + e.length)
    pos += e.length
  }
  const byTag = new Map(entries.map((e) => [e.tag, e]))
  const glyfE = byTag.get('glyf')
  if (glyfE && glyfE.transform === 0) {
    const { glyf, loca, xMins, numGlyphs } = decodeGlyf(glyfE.data!)
    glyfE.data = glyf
    byTag.get('loca')!.data = loca
    const hmtx = byTag.get('hmtx')!
    if (hmtx.transform === 1) {
      const numHMetrics = byTag.get('hhea')!.data!.readUInt16BE(34)
      hmtx.data = decodeHmtx(hmtx.data!, numHMetrics, numGlyphs, xMins)
    }
  }

  // Write the sfnt: tables sorted by tag, each 4-byte aligned.
  const tables = entries.filter((e) => !(fixed && AXIS_TABLES.has(e.tag))).sort((a, b) => (a.tag < b.tag ? -1 : 1))
  const head = Buffer.alloc(12 + 16 * tables.length)
  const pow = 2 ** Math.floor(Math.log2(tables.length))
  head.writeUInt32BE(flavor, 0)
  head.writeUInt16BE(tables.length, 4)
  head.writeUInt16BE(pow * 16, 6)
  head.writeUInt16BE(Math.log2(pow), 8)
  head.writeUInt16BE(tables.length * 16 - pow * 16, 10)
  const bodies: Buffer[] = []
  let offset = head.length
  tables.forEach((t, i) => {
    const data = t.tag === 'head' ? Buffer.from(t.data!) : t.data!
    if (t.tag === 'head') data.writeUInt32BE(0, 8) // checksumAdjustment, set below
    const at = 12 + i * 16
    head.write(t.tag, at, 'latin1')
    head.writeUInt32BE(checksum(data), at + 4)
    head.writeUInt32BE(offset, at + 8)
    head.writeUInt32BE(data.length, at + 12)
    const p = Buffer.alloc((data.length + 3) & ~3)
    data.copy(p)
    bodies.push(p)
    offset += p.length
  })
  const font = Buffer.concat([head, ...bodies])
  const headAt = 12 + tables.findIndex((t) => t.tag === 'head') * 16
  font.writeUInt32BE((0xb1b0afba - checksum(font)) >>> 0, font.readUInt32BE(headAt + 8) + 8)
  return font
}

if (process.argv[2] && process.argv[3]) {
  writeFileSync(process.argv[3], woff2ToTtf(readFileSync(process.argv[2]), { static: process.argv.includes('--static') }))
}
