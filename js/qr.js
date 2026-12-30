/* ============================================================
   自在练 FitFree · 零依赖二维码生成器（QR Code Model 2 · Byte 模式 · 纠错等级 L）
   仅用于「送屏到电视」：把当前页面的大屏地址编码成二维码，电视/投影仪扫码即打开。
   支持 version 1–10（UTF-8 最多约 271 字节），纯同步、无网络请求、无外部库。
   ============================================================ */
(function (global) {
  'use strict';

  /* 纠错等级 L：每版本的码字总数、每块纠错码字数、两组数据块（数量, 每块数据码字数） */
  const VERSIONS = [
    null,
    { size: 21, ec: 7,  g1: [1, 19],  g2: [0, 0],   align: [] },
    { size: 25, ec: 10, g1: [1, 34],  g2: [0, 0],   align: [6, 18] },
    { size: 29, ec: 15, g1: [1, 55],  g2: [0, 0],   align: [6, 22] },
    { size: 33, ec: 20, g1: [1, 80],  g2: [0, 0],   align: [6, 26] },
    { size: 37, ec: 26, g1: [1, 108], g2: [0, 0],   align: [6, 30] },
    { size: 41, ec: 18, g1: [2, 68],  g2: [0, 0],   align: [6, 34] },
    { size: 45, ec: 20, g1: [2, 78],  g2: [0, 0],   align: [6, 22, 38] },
    { size: 49, ec: 24, g1: [2, 97],  g2: [0, 0],   align: [6, 24, 42] },
    { size: 53, ec: 30, g1: [2, 116], g2: [0, 0],   align: [6, 26, 46] },
    { size: 57, ec: 18, g1: [2, 68],  g2: [2, 69],  align: [6, 28, 50] }
  ];

  /* GF(256)，本原多项式 0x11D */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  function rsGenerator(degree) {
    let g = [1];
    for (let i = 0; i < degree; i++) {
      const root = EXP[i];
      const next = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= gfMul(g[j], root);
      }
      g = next;
    }
    return g;
  }
  function rsRemainder(data, degree, gen) {
    const rem = new Array(degree).fill(0);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < degree - 1; j++) rem[j] = rem[j + 1];
      rem[degree - 1] = 0;
      for (let j = 0; j < degree; j++) rem[j] ^= gfMul(gen[j + 1], factor);
    }
    return rem;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder === 'function') return Array.from(new TextEncoder().encode(String(str)));
    const out = [], s = encodeURIComponent(String(str));
    for (let i = 0; i < s.length; i++) {
      if (s.charAt(i) === '%') { out.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
      else out.push(s.charCodeAt(i));
    }
    return out;
  }

  function pickVersion(bytes) {
    for (let v = 1; v < VERSIONS.length; v++) {
      const spec = VERSIONS[v];
      const dataCap = (spec.g1[0] * spec.g1[1]) + (spec.g2[0] * spec.g2[1]);
      const countBits = v < 10 ? 8 : 16;
      const headerBits = 4 + countBits;
      const maxBits = dataCap * 8;
      if (bytes.length * 8 + headerBits <= maxBits) return v;
    }
    return 0;
  }

  function buildCodewords(bytes, ver) {
    const spec = VERSIONS[ver];
    const dataCap = (spec.g1[0] * spec.g1[1]) + (spec.g2[0] * spec.g2[1]);
    const bits = [];
    const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    push(4, 4);                                 /* Byte 模式 0100 */
    push(bytes.length, ver < 10 ? 8 : 16);      /* 字符数 */
    for (let i = 0; i < bytes.length; i++) push(bytes[i], 8);
    const maxBits = dataCap * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    const pads = [0xEC, 0x11];
    for (let i = 0; data.length < dataCap; i++) data.push(pads[i % 2]);

    /* 分块 + RS 纠错 + 交织 */
    const blocks = [];
    const gen = rsGenerator(spec.ec);
    let off = 0;
    const groups = [spec.g1, spec.g2];
    for (let g = 0; g < groups.length; g++) {
      const count = groups[g][0], len = groups[g][1];
      for (let k = 0; k < count; k++) {
        const part = data.slice(off, off + len);
        off += len;
        const ec = rsRemainder(part, spec.ec, gen);
        blocks.push({ data: part, ec: ec });
      }
    }
    const out = [];
    const maxData = Math.max.apply(null, blocks.map((b) => b.data.length));
    for (let i = 0; i < maxData; i++) {
      for (let b = 0; b < blocks.length; b++) if (i < blocks[b].data.length) out.push(blocks[b].data[i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      for (let b = 0; b < blocks.length; b++) out.push(blocks[b].ec[i]);
    }
    return out;
  }

  function bch(data, gen, degree) {
    let rem = data << degree;
    for (let i = degree + 5; i >= 0; i--) {
      if ((rem >> i) & 1) rem ^= gen << (i - degree);
    }
    return rem & ((1 << degree) - 1);
  }

  function formatBits(mask) {
    /* 纠错等级 L 的格式指示位 = 01 */
    const data = (1 << 3) | mask;
    return ((data << 10) | bch(data, 0x537, 10)) ^ 0x5412;
  }
  function versionBits(ver) {
    return (ver << 12) | bch(ver, 0x1F25, 12);
  }

  function maskAt(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return (r * c) % 2 + (r * c) % 3 === 0;
      case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
      case 7: return ((r + c) % 2 + (r * c) % 3) % 2 === 0;
    }
    return false;
  }

  function drawFinder(m, r0, c0, size) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const on = (r >= 0 && r <= 6 && c >= 0 && c <= 6) &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        m[rr][cc] = on ? 1 : 0;
      }
    }
  }
  function drawAlignment(m, r0, c0) {
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const on = Math.max(Math.abs(r), Math.abs(c)) !== 1;
        m[r0 + r][c0 + c] = on ? 1 : 0;
      }
    }
  }

  function penalty(m, size) {
    let score = 0;
    /* 规则 1：连续同色 ≥5 */
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (m[r][c] === m[r][c - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (m[r][c] === m[r - 1][c]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    /* 规则 2：2×2 同色块 */
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
      }
    }
    /* 规则 3：1:1:3:1:1 比例，前后 4 个白模块 */
    const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size - 11; c++) {
        let m1 = true, m2 = true;
        for (let k = 0; k < 11; k++) {
          if (m[r][c + k] !== pat[k]) m1 = false;
          if (m[c + k][r] !== pat[k]) m2 = false;
        }
        if (m1) score += 40;
        if (m2) score += 40;
      }
    }
    /* 规则 4：黑模块占比偏离 50% */
    let dark = 0;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (m[r][c]) dark++;
    const pct = dark * 100 / (size * size);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function placeFormat(m, size, bits) {
    for (let i = 0; i <= 5; i++) m[8][i] = (bits >> i) & 1;
    m[8][7] = (bits >> 6) & 1;
    m[8][8] = (bits >> 7) & 1;
    m[7][8] = (bits >> 8) & 1;
    for (let i = 9; i < 15; i++) m[14 - i][8] = (bits >> i) & 1;
    for (let i = 0; i < 8; i++) m[size - 1 - i][8] = (bits >> i) & 1;
    for (let i = 8; i < 15; i++) m[8][size - 15 + i] = (bits >> i) & 1;
    m[size - 8][8] = 1;
  }
  function placeVersion(m, size, ver) {
    const bits = versionBits(ver);
    for (let i = 0; i < 18; i++) {
      const bit = (bits >> i) & 1;
      const a = Math.floor(i / 3), b = i % 3;
      m[size - 11 + a][b] = bit;
      m[b][size - 11 + a] = bit;
    }
  }

  function makeMatrix(text) {
    const bytes = utf8Bytes(text);
    const ver = pickVersion(bytes);
    if (!ver) return null;
    const spec = VERSIONS[ver], size = spec.size;
    const m = Array.from({ length: size }, () => new Array(size).fill(0));
    const reserved = Array.from({ length: size }, () => new Array(size).fill(false));
    const setFixed = (r, c, v) => { m[r][c] = v; reserved[r][c] = true; };

    /* Finders + 分隔符 */
    drawFinder(m, 0, 0, size); drawFinder(m, 0, size - 7, size); drawFinder(m, size - 7, 0, size);
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const spots = [[r, c], [r, size - 1 - c], [size - 1 - c, r]];
      for (let s = 0; s < spots.length; s++) {
        const rr = spots[s][0], cc = spots[s][1];
        if (rr >= 0 && rr < size && cc >= 0 && cc < size) reserved[rr][cc] = true;
      }
    }
    /* 校正图形 */
    const al = spec.align;
    for (let i = 0; i < al.length; i++) {
      for (let j = 0; j < al.length; j++) {
        const r0 = al[i], c0 = al[j];
        if ((r0 === 6 && c0 === 6) || (r0 === 6 && c0 === al[al.length - 1]) || (r0 === al[al.length - 1] && c0 === 6)) continue;
        drawAlignment(m, r0, c0);
        for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) reserved[r0 + r][c0 + c] = true;
      }
    }
    /* 定时图形 */
    for (let i = 8; i < size - 8; i++) { setFixed(6, i, i % 2 === 0 ? 1 : 0); setFixed(i, 6, i % 2 === 0 ? 1 : 0); }
    /* 预留格式信息与版本信息位置 */
    for (let i = 0; i < 9; i++) {
      if (!reserved[8][i]) { reserved[8][i] = true; m[8][i] = 0; }
      if (!reserved[i][8]) { reserved[i][8] = true; m[i][8] = 0; }
    }
    for (let i = 0; i < 8; i++) { reserved[8][size - 1 - i] = true; reserved[size - 1 - i][8] = true; }
    if (ver >= 7) {
      for (let i = 0; i < 18; i++) {
        const a = Math.floor(i / 3), b = i % 3;
        reserved[size - 11 + a][b] = true;
        reserved[b][size - 11 + a] = true;
      }
    }

    /* 数据比特流 */
    const cw = buildCodewords(bytes, ver);
    const bits = [];
    for (let i = 0; i < cw.length; i++) for (let j = 7; j >= 0; j--) bits.push((cw[i] >> j) & 1);

    let idx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const row = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const col = right - j;
          if (!reserved[row][col]) {
            m[row][col] = idx < bits.length ? bits[idx++] : 0;
          }
        }
      }
    }

    /* 选最佳掩码 */
    let best = null, bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const cand = m.map((row) => row.slice());
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!reserved[r][c] && maskAt(mask, r, c)) cand[r][c] ^= 1;
        }
      }
      placeFormat(cand, size, formatBits(mask));
      if (ver >= 7) placeVersion(cand, size, ver);
      const sc = penalty(cand, size);
      if (sc < bestScore) { bestScore = sc; best = cand; }
    }
    return { version: ver, size: size, modules: best };
  }

  /** 生成可直接 innerHTML 的二维码 SVG（含 4 模块静区） */
  function svg(text, opts) {
    const o = opts || {};
    const q = makeMatrix(text);
    if (!q) return '';
    const quiet = typeof o.quiet === 'number' ? o.quiet : 4;
    const total = q.size + quiet * 2;
    const fg = o.fg || '#090b0e';
    const bg = o.bg || '#ffffff';
    const cells = [];
    for (let r = 0; r < q.size; r++) {
      for (let c = 0; c < q.size; c++) {
        if (q.modules[r][c]) cells.push('M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z');
      }
    }
    return '<svg class="cast-qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '"' +
      ' role="img" aria-label="电视投屏二维码" shape-rendering="crispEdges">' +
      '<rect width="' + total + '" height="' + total + '" fill="' + bg + '"/>' +
      '<path d="' + cells.join('') + '" fill="' + fg + '"/></svg>';
  }

  global.FitQR = { makeMatrix: makeMatrix, svg: svg, versions: VERSIONS };
})(typeof window !== 'undefined' ? window : globalThis);
