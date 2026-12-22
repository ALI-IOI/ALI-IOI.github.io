// A small QR code encoder (ISO/IEC 18004): byte mode, error correction level M, versions 1 to 6, up to 106 bytes.
// qrPath(text) gives an SVG path with one square per dark module and the quiet zone of 4 modules included.
// version: [data codewords per block, error-correction codewords per block, blocks]
const VERSIONS = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [32, 18, 2], [43, 24, 2], [27, 16, 4]];

// ---- arithmetic in GF(256) with x^8 + x^4 + x^3 + x^2 + 1
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function errorCodewords(data, count) {
  let generator = [1];
  for (let i = 0; i < count; i++) generator = [...generator, 0].map((g, k) => g ^ times(k ? generator[k - 1] : 0, EXP[i]));
  const rest = [...data, ...Array(count).fill(0)];
  for (let i = 0; i < data.length; i++) { const lead = rest[i]; generator.forEach((g, k) => { rest[i + k] ^= times(g, lead); }); }
  return rest.slice(data.length);
}

function codewords(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const version = VERSIONS.findIndex((v) => v && v[0] * v[2] >= bytes.length + 2);
  if (version < 0) throw new Error("Too long for this encoder");
  const [size, ec, blocks] = VERSIONS[version], total = size * blocks;
  let bits = "0100" + bytes.length.toString(2).padStart(8, "0") + bytes.map((b) => b.toString(2).padStart(8, "0")).join("") + "0000";
  bits = bits.slice(0, total * 8).padEnd(Math.ceil(Math.min(bits.length, total * 8) / 8) * 8, "0");
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let pad = 0xec; data.length < total; pad ^= 0xec ^ 0x11) data.push(pad);
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * size, (i + 1) * size)), checks = parts.map((p) => errorCodewords(p, ec));
  const woven = [];
  for (let i = 0; i < size; i++) for (const p of parts) woven.push(p[i]);
  for (let i = 0; i < ec; i++) for (const c of checks) woven.push(c[i]);
  return { version, bits: woven.map((b) => b.toString(2).padStart(8, "0")).join("") };
}

const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2,
  (r, c) => (r * c) % 2 + (r * c) % 3, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2];

function format(mask) {   // level M is 00; five bits, ten check bits, then the fixed mask
  let rest = mask << 10;
  for (let i = 4; i >= 0; i--) if (rest & (1 << (i + 10))) rest ^= 0x537 << i;
  return ((mask << 10) | rest) ^ 0x5412;
}

export function qrMatrix(text) {
  const { version, bits } = codewords(text), n = 17 + 4 * version;
  const fixed = Array.from({ length: n }, () => Array(n).fill(null));
  const put = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) fixed[r][c] = v; };
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]])   // finders with their white border
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) put(r0 + r, c0 + c, r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r % 6 === 0 || c % 6 === 0 || (r > 1 && r < 5 && c > 1 && c < 5)));
  if (version > 1) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) put(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < n - 8; i++) { fixed[6][i] = i % 2 === 0; fixed[i][6] = i % 2 === 0; }
  const withFormat = (mask) => {
    const m = fixed.map((r) => [...r]), f = format(mask), bit = (i) => Boolean((f >> i) & 1);
    for (let i = 0; i < 15; i++) {
      const at = i < 6 ? i : i < 8 ? i + 1 : n - 15 + i;               // down column 8
      m[at][8] = bit(i);
      const along = i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i;          // along row 8
      m[8][along] = bit(i);
    }
    m[n - 8][8] = true;
    return m;
  };
  const candidates = MASKS.map((hit, mask) => {
    const m = withFormat(mask); let k = 0;
    for (let right = n - 1; right > 0; right -= 2) {
      if (right === 6) right = 5;                                      // skip the timing column
      const up = ((n - 1 - (right > 6 ? right : right + 1)) / 2) % 2 === 0;
      for (let i = 0; i < n; i++) for (const c of [right, right - 1]) {
        const r = up ? n - 1 - i : i;
        if (m[r][c] === null) m[r][c] = (bits[k++] === "1") !== (hit(r, c) === 0);
      }
    }
    return m;
  });
  return candidates.reduce((a, b) => (penalty(b) < penalty(a) ? b : a));
}

function penalty(m) {
  const n = m.length, lines = [...m, ...m.map((_, c) => m.map((r) => r[c]))].map((l) => l.map((v) => (v ? 1 : 0)).join(""));
  let p = 0, dark = 0;
  for (const l of lines) {
    for (const run of l.match(/0{5,}|1{5,}/g) ?? []) p += run.length - 2;
    for (let i = 0; i + 11 <= n; i++) { const s = l.slice(i, i + 11); if (s === "10111010000" || s === "00001011101") p += 40; }
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    dark += m[r][c];
    if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) p += 3;
  }
  return p + 10 * Math.floor(Math.abs(dark / n / n * 100 - 50) / 5);
}

export function qrPath(text) {
  const m = qrMatrix(text);
  return { size: m.length + 8, d: m.flatMap((row, r) => row.flatMap((v, c) => (v ? [`M${c + 4} ${r + 4}h1v1h-1z`] : []))).join("") };
}
