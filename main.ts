// Fastest Top-10 Word Frequency Sprint in Node (make.fun).
// Reads the one test file in MAKEFUN_INPUT_DIR (fallback /input),
// counts its lowercase words, writes the ten most frequent to
// MAKEFUN_OUTPUT_DIR (fallback /output) as "<word> <count>" lines,
// count descending then word ascending. Standard library only.
//
// Counting avoids allocating a string per occurrence:
//  - words of 1-3 letters: packed base-32 into a direct count array;
//  - words of 4-10 letters: packed base-32 (5 bits per letter, first
//    letter most significant, digits 1-26 so the packing is exact and
//    unambiguous in a Float64) into an open-addressing hash table over
//    typed arrays, keyed by the full packed word, never by hash alone;
//  - words of 11-16 letters: counted in a Map by their string;
//  - longer words: an open-addressing table keyed by length, the
//    packed first ten letters and a hash of the rest, with every hit
//    verified byte for byte against the first occurrence in the input
//    buffer, so hash collisions can never merge distinct words.
// Only words that can reach the top ten are ever decoded to strings.
process.umask(18); // output file lands 0644 whatever the inherited umask
const fs = require('fs');
const env = process.env;
const inDir = env.MAKEFUN_INPUT_DIR || '/input';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const n = buf.length;
const outPath = (env.MAKEFUN_OUTPUT_DIR || '/output') + '/' + name.slice(0, -2) + 'out';
if (n === 0) { // empty input: skip allocating the counting tables
  fs.writeFileSync(outPath, '');
  process.exit(0);
}

// Two-letter chunks for decoding packed words back to strings.
const T2 = [];
for (let a = 0; a < 32; a++)
  for (let b = 0; b < 32; b++) T2.push(String.fromCharCode(96 + a, 96 + b));
function decode(k) {
  let s = '';
  while (k >= 1024) {
    const r = k % 1024;
    s = T2[r] + s;
    k = (k - r) / 1024;
  }
  if (k >= 32) s = T2[k] + s;
  else if (k > 0) s = String.fromCharCode(96 + k) + s;
  return s;
}

let cap = 1 << 15;
while (cap < n / 24) cap <<= 1;
let keys = new Float64Array(cap);
let cnts = new Int32Array(cap);
let used = 0;
const dc = new Int32Array(32768); // direct counts, words of <= 3 letters
const touched = [];
const mid = new Map(); // words of 11-16 letters, by string
let lcap = 4096, lhash = null, lstart, llen, lcnt, lpre, lused = 0;

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) { i++; continue; } // whitespace: space, tab, LF, CR
  const st = i;
  let k = 0, h = 0;
  while (i < n) {
    c = buf[i];
    if (c < 97 || c > 122) break;
    const d = i - st;
    if (d < 10) k = k * 32 + (c - 96); // pack the first ten letters
    else if (d >= 16) h = Math.imul(h ^ c, 16777619); // hash the tail
    i++;
  }
  const len = i - st;
  if (len <= 3) {
    if (dc[k] === 0) touched.push(k);
    dc[k]++;
  } else if (len <= 10) {
    if (used * 2 > cap) { // grow at load factor 1/2, rehash
      const ok = keys, oc = cnts;
      cap <<= 1;
      keys = new Float64Array(cap);
      cnts = new Int32Array(cap);
      const mask = cap - 1;
      for (let j = 0; j < ok.length; j++) {
        const kk = ok[j];
        if (!kk) continue;
        let hh = (Math.imul(kk, 2654435761) >>> 0) & mask;
        while (keys[hh]) hh = (hh + 1) & mask;
        keys[hh] = kk;
        cnts[hh] = oc[j];
      }
    }
    const mask = cap - 1;
    let hh = (Math.imul(k, 2654435761) >>> 0) & mask;
    for (;;) {
      const kk = keys[hh];
      if (kk === k) { cnts[hh]++; break; }
      if (kk === 0) { keys[hh] = k; cnts[hh] = 1; used++; break; }
      hh = (hh + 1) & mask;
    }
  } else if (len <= 16) {
    const w = buf.toString('latin1', st, i);
    mid.set(w, (mid.get(w) || 0) + 1);
  } else {
    if (lhash === null) {
      lhash = new Int32Array(lcap);
      lstart = new Int32Array(lcap);
      llen = new Int32Array(lcap);
      lcnt = new Int32Array(lcap);
      lpre = new Float64Array(lcap);
    }
    if (lused * 2 > lcap) {
      const oh = lhash, os = lstart, ol = llen, oc = lcnt, op = lpre;
      lcap <<= 1;
      lhash = new Int32Array(lcap);
      lstart = new Int32Array(lcap);
      llen = new Int32Array(lcap);
      lcnt = new Int32Array(lcap);
      lpre = new Float64Array(lcap);
      const mask = lcap - 1;
      for (let j = 0; j < oh.length; j++) {
        if (!oc[j]) continue;
        let hh = oh[j] & mask;
        while (lcnt[hh]) hh = (hh + 1) & mask;
        lhash[hh] = oh[j];
        lstart[hh] = os[j];
        llen[hh] = ol[j];
        lcnt[hh] = oc[j];
        lpre[hh] = op[j];
      }
    }
    const mask = lcap - 1;
    const hh = (h ^ len) | 0;
    let idx = hh & mask;
    for (;;) {
      if (lcnt[idx] === 0) {
        lhash[idx] = hh;
        lstart[idx] = st;
        llen[idx] = len;
        lcnt[idx] = 1;
        lpre[idx] = k;
        lused++;
        break;
      }
      if (lhash[idx] === hh && llen[idx] === len && lpre[idx] === k &&
          buf.compare(buf, lstart[idx], lstart[idx] + len, st, i) === 0) {
        lcnt[idx]++;
        break;
      }
      idx = (idx + 1) & mask;
    }
  }
}

// Keep the best ten as we scan the counters: count descending, then
// word ascending, so ties at the tenth place go to the words that
// come first in byte order.
const tc = [], tw = [];
function consider(c, w) {
  const m = tc.length;
  if (m === 10 && (c < tc[9] || (c === tc[9] && w >= tw[9]))) return;
  let j = m - 1;
  while (j >= 0 && (tc[j] < c || (tc[j] === c && tw[j] > w))) j--;
  tc.splice(j + 1, 0, c);
  tw.splice(j + 1, 0, w);
  if (tc.length > 10) { tc.length = 10; tw.length = 10; }
}
for (const k of touched) {
  const c = dc[k];
  if (tc.length === 10 && c < tc[9]) continue;
  consider(c, decode(k));
}
for (let j = 0; j < cap; j++) {
  const k = keys[j];
  if (!k) continue;
  const c = cnts[j];
  if (tc.length === 10 && c < tc[9]) continue;
  consider(c, decode(k));
}
mid.forEach((c, w) => consider(c, w));
if (lhash !== null) {
  for (let j = 0; j < lcap; j++) {
    if (!lcnt[j]) continue;
    const c = lcnt[j];
    if (tc.length === 10 && c < tc[9]) continue;
    consider(c, buf.toString('latin1', lstart[j], lstart[j] + llen[j]));
  }
}

let out = '';
for (let j = 0; j < tc.length; j++) out += tw[j] + ' ' + tc[j] + '\n';
fs.writeFileSync(outPath, out);
