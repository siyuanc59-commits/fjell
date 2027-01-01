// 大标题的字体只裁了网页里出现的字；改了文字，这里会说缺哪几个，要从寒蝉团圆体重新裁一份 web/title.woff2。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'

const dir = new URL('../web/', import.meta.url), read = f => fs.readFileSync(new URL(f, dir))
/** 从 woff2 里读出字体认得哪些字。 */
function glyphs(b) {
  let o = 48, at = 0, cmap = null
  const len = () => { let n = 0, c; do { c = b[o++]; n = n * 128 + (c & 127) } while (c & 128); return n }
  for (let i = b.readUInt16BE(12); i--;) { const f = b[o++], id = f & 63, v = f >> 6; if (id === 63) o += 4
    const n = len(), m = (id === 10 || id === 11 ? v !== 3 : v !== 0) ? len() : n; if (id === 0) cmap = [at, n]; at += m }
  const t = brotliDecompressSync(b.subarray(o, o + b.readUInt32BE(20))).subarray(cmap[0], cmap[0] + cmap[1]), out = new Set()
  for (let i = 0; i < t.readUInt16BE(2); i++) { const s = t.readUInt32BE(8 + i * 8); if (t.readUInt16BE(s) !== 4) continue
    const n = t.readUInt16BE(s + 6); for (let k = 0; k < n; k += 2) { const end = t.readUInt16BE(s + 14 + k), from = t.readUInt16BE(s + 16 + n + k); for (let c = from; c <= end && c < 65535; c++) out.add(String.fromCharCode(c)) } }
  return out
}
// 字体本来就没有“腘”，动作名里有它时由系统字体补上。
test('标题字体里有网页用到的每个汉字', () => {
  const have = glyphs(read('title.woff2')), miss = new Set()
  for (const f of fs.readdirSync(dir)) if (/\.(js|json|html)$/.test(f)) for (const c of read(f).toString()) if (/[\u4e00-\u9fff]/.test(c) && !have.has(c) && c !== '腘') miss.add(c)
  assert.ok(have.size > 1000); assert.equal([...miss].join(''), '')
})
