// Pop-out portrait cut-outs for /about (V.3 photos → transparent WebP)
// ---------------------------------------------------------------------------
// To redo ดร.อิสระ (b11, new source with a beige disc drawn in): EXTRA_BG=220,209,193 OPEN=6 node scripts/pop-portraits.cjs public/img/about public/img/about/pop b11
// Usage (from web/):
//   node scripts/pop-portraits.cjs public/img/about public/img/about/pop b1 b2 … a6 thanong
//
// The V.3 photos are flat cream (#F7F2E8) squares; the designer's circle is the
// one the suit is clipped by. For each photo:
//   1. background = flood fill from the border through near-cream pixels
//   2. circle     = least-squares fit to the body's lower edge (bottom + lower
//                   sides), trimmed of arm points inside it — matches the faint
//                   circle line where one is visible (±3px)
//   3. walled flood = background may only enter the circle through its upper
//                   arc, so cream-coloured shirts are never eaten from below
//   3b. head        = convex outline filled above the circle top, so pale
//                   cheek / chin highlights are never punched out (the old bug)
//   4. mask       = circle ∪ (head band above the circle's centre)
//   5. canvas     = width = circle Ø, height = RATIO × width, circle flush with
//                   the bottom (CSS draws the same circle: aspect-square, bottom)
// No colour filters or blend modes are involved; skin pixels are untouched.
const sharp = require(require.resolve("sharp", { paths: [process.cwd()] }));
sharp.cache(false);
const fs = require("fs");
const [srcDir, outDir, ...names] = process.argv.slice(2);
const RATIO = Number(process.env.RATIO || 1.38);
const OUTW = 640; // cap only — smaller circles keep their native size

async function cut(name) {
  const { data, info } = await sharp(`${srcDir}/${name}.webp`).flatten({ background: "#F7F2E8" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const px = (k) => [data[k * 3], data[k * 3 + 1], data[k * 3 + 2]];
  const ref = px(2 * W + 2);
  const dist3 = (c, r) => Math.abs(c[0] - r[0]) + Math.abs(c[1] - r[1]) + Math.abs(c[2] - r[2]);
  // EXTRA_BG="r,g,b": a second backdrop colour (e.g. a beige disc already drawn in the photo)
  const extra = process.env.EXTRA_BG ? process.env.EXTRA_BG.split(",").map(Number) : null;
  const near = (c, t) => dist3(c, ref) < t || (extra !== null && dist3(c, extra) < t);

  // 1. background flood
  const bg = new Uint8Array(N), q = [];
  const seed = (k) => { if (!bg[k] && near(px(k), 24) && px(k)[0] - px(k)[2] >= 5) { bg[k] = 1; q.push(k); } };
  for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  while (q.length) { const k = q.pop(), x = k % W, y = (k / W) | 0;
    if (x > 0) seed(k - 1); if (x < W - 1) seed(k + 1); if (y > 0) seed(k - W); if (y < H - 1) seed(k + W); }

  // 2. circle from the lower body edge
  let pts = [];
  for (let x = 0; x < W; x++) for (let y = H - 1; y > H * 0.45; y--) if (!bg[y * W + x]) { pts.push([x, y]); break; }
  for (let y = Math.round(H * 0.65); y < H; y++) {
    let l = -1, r = -1; for (let x = 0; x < W; x++) if (!bg[y * W + x]) { if (l < 0) l = x; r = x; }
    if (l >= 0) pts.push([l, y], [r, y]);
  }
  let cx = W / 2, cy = H / 2, R = W / 2;
  for (let pass = 0; pass < 6; pass++) {
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0; const n = pts.length;
    for (const [x, y] of pts) { const z = x * x + y * y; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z; }
    const A = [[sxx, sxy, sx, sxz], [sxy, syy, sy, syz], [sx, sy, n, sz]];
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const f = A[j][i] / A[i][i]; for (let c = i; c < 4; c++) A[j][c] -= f * A[i][c]; }
    const s = [0, 0, 0]; for (let i = 2; i >= 0; i--) { let v = A[i][3]; for (let c = i + 1; c < 3; c++) v -= A[i][c] * s[c]; s[i] = v / A[i][i]; }
    cx = s[0] / 2; cy = s[1] / 2; R = Math.sqrt(s[2] + cx * cx + cy * cy);
    const res = pts.map(([x, y]) => Math.abs(Math.hypot(x - cx, y - cy) - R));
    const cutoff = Math.max(2, [...res].sort((a, b) => a - b)[Math.floor(res.length * 0.6)]);
    pts = pts.filter((_, i) => res[i] <= cutoff);
  }

  // 3. final background = flood through an "opened" cream mask: cream pixels are
  //    eroded by OPEN px before flooding from the border, then the reached area
  //    grows back by OPEN px inside the cream. Narrow cream channels (e.g. a
  //    white shirt that is exactly the backdrop colour, reached only past the
  //    collar) are too thin to pass, so the shirt is kept.
  const OPEN = Number(process.env.OPEN || 10);
  // cream = the backdrop colour, plus the faint circle line drawn on it (±4px of
  // the fitted circle, slightly brighter/darker) so that line is not a wall
  const cream = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    const x = k % W, y = (k / W) | 0, c = px(k);
    const onRing = Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - R) <= 5;
    // on the rim: also the soft anti-aliased blend between a drawn disc and the backdrop
    cream[k] = (near(c, 24) && c[0] - c[2] >= 5) || (onRing && near(c, extra ? 70 : 45)) ? 1 : 0;
  }
  // distance-limited erosion via two-pass chamfer distance to the nearest non-cream pixel
  const dist = new Float32Array(N); for (let k = 0; k < N; k++) dist[k] = cream[k] ? 1e9 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (!dist[k]) continue;
    if (x > 0) dist[k] = Math.min(dist[k], dist[k - 1] + 1); if (y > 0) dist[k] = Math.min(dist[k], dist[k - W] + 1);
    if (x > 0 && y > 0) dist[k] = Math.min(dist[k], dist[k - W - 1] + 1.414); if (x < W - 1 && y > 0) dist[k] = Math.min(dist[k], dist[k - W + 1] + 1.414); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const k = y * W + x; if (!dist[k]) continue;
    if (x < W - 1) dist[k] = Math.min(dist[k], dist[k + 1] + 1); if (y < H - 1) dist[k] = Math.min(dist[k], dist[k + W] + 1);
    if (x < W - 1 && y < H - 1) dist[k] = Math.min(dist[k], dist[k + W + 1] + 1.414); if (x > 0 && y < H - 1) dist[k] = Math.min(dist[k], dist[k + W - 1] + 1.414); }
  // the image border counts as open space (cream beyond it)
  const core = new Uint8Array(N); for (let k = 0; k < N; k++) { const x = k % W, y = (k / W) | 0; const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    core[k] = cream[k] && (dist[k] > OPEN || edge < OPEN) ? 1 : 0; }
  const reach = new Uint8Array(N), q3 = [];
  const seed3 = (k) => { if (!reach[k] && core[k]) { reach[k] = 1; q3.push(k); } };
  for (let x = 0; x < W; x++) { seed3(x); seed3((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed3(y * W); seed3(y * W + W - 1); }
  while (q3.length) { const k = q3.pop(), x = k % W, y = (k / W) | 0;
    if (x > 0) seed3(k - 1); if (x < W - 1) seed3(k + 1); if (y > 0) seed3(k - W); if (y < H - 1) seed3(k + W); }
  // grow back by OPEN px within cream (BFS limited by steps)
  const bg2 = new Uint8Array(reach); let frontier = []; for (let k = 0; k < N; k++) if (reach[k]) frontier.push(k);
  for (let step = 0; step < OPEN + 1 && frontier.length; step++) { const next = [];
    for (const k of frontier) { const x = k % W, y = (k / W) | 0;
      for (const j of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) if (j >= 0 && !bg2[j] && cream[j]) { bg2[j] = 1; next.push(j); } }
    frontier = next; }
  const fg = new Uint8Array(N); for (let k = 0; k < N; k++) fg[k] = bg2[k] ? 0 : 1;

  // 4. head: fill its convex outline for the rows above the circle's top edge
  //    (plus a little, to reach the cheeks). Blown-out cheek / chin highlights
  //    that touch the cream are kept; nothing below can be affected.
  {
    const yEnd = Math.min(H - 1, Math.round(cy - R)); // above the circle only — never reaches the shoulders
    const hp = [];
    for (let y = 0; y <= yEnd; y++) {
      let l = -1, r = -1;
      for (let x = Math.max(0, Math.round(cx - R * 0.62)); x < Math.min(W, Math.round(cx + R * 0.62)); x++) if (fg[y * W + x]) { if (l < 0) l = x; r = x; }
      if (l >= 0) hp.push([l, y], [r, y]);
    }
    if (hp.length > 6) {
      hp.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lower = [], upper = [];
      for (const pt of hp) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop(); lower.push(pt); }
      for (let i = hp.length - 1; i >= 0; i--) { const pt = hp[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop(); upper.push(pt); }
      const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
      for (let y = 0; y <= yEnd; y++) {
        const xs = [];
        for (let i = 0; i < hull.length; i++) {
          const a = hull[i], b = hull[(i + 1) % hull.length];
          if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
        xs.sort((p, q) => p - q);
        for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i]); x <= Math.floor(xs[i + 1]); x++) fg[y * W + x] = 1;
      }
    }
  }
  // and any enclosed background pocket anywhere (not reachable from outside)
  const out = new Uint8Array(N), q2 = [];
  const seed2 = (k) => { if (!out[k] && !fg[k]) { out[k] = 1; q2.push(k); } };
  for (let x = 0; x < W; x++) { seed2(x); seed2((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed2(y * W); seed2(y * W + W - 1); }
  while (q2.length) { const k = q2.pop(), x = k % W, y = (k / W) | 0;
    if (x > 0) seed2(k - 1); if (x < W - 1) seed2(k + 1); if (y > 0) seed2(k - W); if (y < H - 1) seed2(k + W); }
  for (let k = 0; k < N; k++) if (!out[k]) fg[k] = 1;

  // 4. mask: circle ∪ head band
  const band = R * 0.62;
  const rgba = Buffer.alloc(N * 4);
  for (let k = 0; k < N; k++) {
    const x = k % W, y = (k / W) | 0;
    const inC = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= R;
    const inBand = y < cy && Math.abs(x - cx) < band;
    rgba[k * 4] = data[k * 3]; rgba[k * 4 + 1] = data[k * 3 + 1]; rgba[k * 4 + 2] = data[k * 3 + 2];
    rgba[k * 4 + 3] = fg[k] && (inC || inBand) ? 255 : 0;
  }
  // 1px soft edge
  const a2 = Buffer.from(rgba);
  for (let k = 0; k < N; k++) {
    if (!rgba[k * 4 + 3]) continue;
    const x = k % W, y = (k / W) | 0; let s = 0, t = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; t++; s += rgba[(ny * W + nx) * 4 + 3]; }
    a2[k * 4 + 3] = Math.round(s / t);
  }

  // 5. normalised canvas
  const cw = Math.round(2 * R), ch = Math.round(cw * RATIO);
  const left = Math.round(cx - R), top = Math.round(cy + R - ch);
  const pad = { top: Math.max(0, -top), left: Math.max(0, -left), right: Math.max(0, left + cw - W), bottom: Math.max(0, Math.round(cy + R) - H) };
  const ext = await sharp(a2, { raw: { width: W, height: H, channels: 4 } })
    .extend({ ...pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const buf = await sharp(ext).extract({ left: left + pad.left, top: top + pad.top, width: cw, height: ch })
    /* native resolution: never upscale (upscaling is what blurred the modal) */
    .resize(Math.min(cw, OUTW), Math.round(Math.min(cw, OUTW) * RATIO)).webp({ quality: 86, alphaQuality: 92 }).toBuffer();
  fs.writeFileSync(`${outDir}/${name}.webp`, buf);

  // report: head clearance (first opaque row) and whether the head touches the top
  const o = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let first = -1, firstCount = 0;
  for (let y = 0; y < o.info.height && first < 0; y++) { let c = 0; for (let x = 0; x < o.info.width; x++) if (o.data[(y * o.info.width + x) * 4 + 3] > 40) c++; if (c) { first = y; firstCount = c; } }
  const headroom = first / Math.min(cw, OUTW);
  return { name, R: +R.toFixed(1), headroom: +headroom.toFixed(3), cutAtTop: first === 0 && firstCount > 20, needRatio: +(RATIO - headroom + 0.03).toFixed(3) };
}

(async () => {
  for (const n of names) console.log(JSON.stringify(await cut(n)));
})();
