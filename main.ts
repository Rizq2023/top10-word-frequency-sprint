// Top-10 word frequency, one byte pass over the input buffer.
//
// Words of up to eleven letters are packed into a single number: each
// letter contributes a base-27 digit (a=1 .. z=26) and the result is
// left-aligned in an eleven-digit field. Left alignment makes numeric
// order of the packed codes identical to lexicographic order of the
// words (a shorter word that prefixes a longer one sorts first, since
// its trailing digits are zero), so tie-breaking in the top ten needs
// no string compares at all. Counting is a Map from packed code to a
// plain number count: no per-word string is ever allocated for the
// common case, and only the final ten codes are decoded back to text.
//
// Words longer than eleven letters take a side path keyed by their
// exact latin1 text, so hash collisions can never merge distinct
// words and very long shared prefixes stay correct. Counts are JS
// numbers, far beyond the 65,535 ceiling a 16-bit counter would hit.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const POW27 = [1];
for (let i = 1; i <= 11; i++) POW27[i] = POW27[i - 1] * 27;

function solve(buf) {
  const packed = new Map();
  const longWords = new Map();
  const n = buf.length;
  let i = 0;
  while (i < n) {
    while (i < n && buf[i] < 97) i++; // skip whitespace bytes
    // Pack at most the first eleven letters; a twelfth letter means the
    // word belongs to the exact-text side path, so from there on we
    // only walk to its end without touching the code.
    let j = i;
    let code = 0;
    const packEnd = Math.min(n, i + 11);
    while (j < packEnd && buf[j] >= 97) {
      code = code * 27 + (buf[j] - 96);
      j++;
    }
    if (j < n && buf[j] >= 97) {
      // Longer than eleven letters: find the end, count by exact text.
      while (j < n && buf[j] >= 97) j++;
      const w = buf.toString('latin1', i, j);
      longWords.set(w, (longWords.get(w) || 0) + 1);
    } else if (j > i) {
      code *= POW27[11 - (j - i)]; // left-align: numeric order = word order
      packed.set(code, (packed.get(code) || 0) + 1);
    }
    i = j;
  }

  // Bounded insertion into a ten-slot ranking: count descending, then
  // packed code ascending, which is word order by construction.
  const top = [];
  for (const [code, count] of packed) {
    if (top.length < 10 || count > top[9][1] ||
        (count === top[9][1] && code < top[9][0])) {
      let k = top.length;
      while (k > 0 && (top[k - 1][1] < count ||
             (top[k - 1][1] === count && top[k - 1][0] > code))) {
        top[k] = top[k - 1];
        k--;
      }
      top[k] = [code, count];
      if (top.length > 10) top.length = 10;
    }
  }

  const decode = (code) => {
    let s = '';
    for (let p = 10; p >= 0; p--) {
      const d = Math.floor(code / POW27[p]) % 27;
      if (d) s += String.fromCharCode(96 + d);
    }
    return s;
  };

  const rows = top.map(([code, count]) => [decode(code), count]);
  for (const [w, count] of longWords) rows.push([w, count]);
  rows.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return rows.slice(0, 10).map(([w, c]) => w + ' ' + c).join('\n');
}

let inputName = null;
try {
  const names = readdirSync('/input').filter((f) => f.endsWith('.in'));
  if (names.length) inputName = names[0];
} catch { /* no /input directory: fall through to stdin */ }

if (inputName) {
  const answer = solve(readFileSync('/input/' + inputName));
  writeFileSync('/output/' + inputName.replace(/\.in$/, '.out'),
    answer ? answer + '\n' : '');
} else {
  const answer = solve(readFileSync(0));
  if (answer) process.stdout.write(answer + '\n');
}
