// Only horizontal lines are handled here. Use the general-purpose reader for complex layouts.
export function locateLines({ data, width: w, height: h }) {
  const lum = new Uint8Array(w * h),
    rowCounts = new Uint32Array(h);
  const minInk = Math.max(3, Math.round(w * 0.002));
  for (let i = 0; i < lum.length; i++) {
    const j = 4 * i;
    lum[i] = (data[j] * 77 + data[j + 1] * 150 + data[j + 2] * 29) >> 8;
  }
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const hist = new Uint32Array(32);
    for (let x = 0; x < w; x++) hist[lum[y * w + x] >> 3]++;
    const bg = hist.indexOf(Math.max(...hist)) * 8 + 4;
    for (let x = 0; x < w; x++) {
      if (Math.abs(lum[y * w + x] - bg) > 62) {
        mask[y * w + x] = 1;
        rowCounts[y]++;
      }
    }
  }
  const groups = [];
  let start = -1,
    last = -1;
  for (let y = 0; y <= h + 2; y++) {
    if (rowCounts[y] >= minInk) {
      if (start < 0) start = y;
      last = y;
    } else if (start >= 0 && y - last >= 3) {
      if (last - start >= 7) groups.push([start, last]);
      start = -1;
    }
  }
  const boxes = [];
  for (const [top, bottom] of groups) {
    const height = bottom - top + 1;
    let left = w,
      right = 0,
      bright = 0,
      total = 0;
    for (let x = 0; x < w; x++) {
      let col = 0;
      for (let y = top; y <= bottom; y++) {
        col += mask[y * w + x];
        if (!mask[y * w + x]) {
          total++;
          bright += lum[y * w + x];
        }
      }
      if (col >= 2) {
        left = Math.min(x, left);
        right = x;
      }
    }
    const width = right - left + 1;
    // A final wrapped syllable may reverse the meaning. Keep glyph-size lines
    // and flag them for correction instead of treating them as decorations.
    if (width < height * 0.42) continue;
    if (width / height > 47 || height < 9) return [];
    boxes.push({
      short: width < height * 1.6,
      x: left,
      y: top,
      w: width,
      h: height,
      dark: bright < total * 120,
    });
  }
  return boxes;
}
export function ctc(values, tokens) {
  let text = "",
    prior = -1,
    unsure = false;
  for (let base = 0; base < values.length; base += tokens.length) {
    let winner = 0;
    for (let j = 1; j < tokens.length; j++) if (values[base + j] > values[base + winner]) winner = j;
    if (winner !== prior && winner) {
      text += tokens[winner];
      if (values[base + winner] < 0.8) unsure = true;
    }
    prior = winner;
  }
  return { text: text.normalize("NFC").trim(), unsure };
}
