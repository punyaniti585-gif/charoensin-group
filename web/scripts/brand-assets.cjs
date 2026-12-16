/* Brand assets, generated (run: node scripts/brand-assets.cjs from web/):
 *
 * 1. Favicon / app icons from the gold "S" emblem (public/img/careers/s-emblem.webp):
 *    trimmed, centred on a square transparent canvas.
 *      public/favicon.ico      16 / 32 / 48 px (PNG-in-ICO)
 *      public/icon.png         512 px, transparent
 *      public/apple-icon.png   180 px on the site's cream #FAF8F3 (iOS shows
 *                              a transparent touch icon on black)
 *
 * 2. Transparent, trimmed logos for the companies that have no
 *    public/img/affiliate-*.png: the white background is removed by a flood
 *    fill from the image border only (white inside a logo is kept), then the
 *    empty margin is trimmed.  → public/img/logos/clean/<id>.png
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const PUB = path.join(__dirname, "..", "public");

async function squareEmblem(size, background) {
  const trimmed = await sharp(path.join(PUB, "img/careers/s-emblem.webp")).trim({ threshold: 1 }).toBuffer();
  const pad = Math.round(size * 0.04);
  const inner = await sharp(trimmed)
    .resize(size - pad * 2, size - pad * 2, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: inner, left: pad, top: pad }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function ico(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

async function cleanLogo(file) {
  const { data, info } = await sharp(file).flatten({ background: "#ffffff" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const seen = new Uint8Array(W * H);
  const stack = [];
  const light = (i) => Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) >= 225;
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const i = stack.pop();
    if (seen[i] || !light(i)) continue;
    seen[i] = 1;
    const x = i % W;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (i >= W) stack.push(i - W);
    if (i < W * (H - 1)) stack.push(i + W);
  }
  // fully transparent on pure white, a soft edge on the anti-aliased rim
  for (let i = 0; i < W * H; i++) {
    if (!seen[i]) continue;
    const m = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    data[i * 4 + 3] = m >= 245 ? 0 : Math.round(((245 - m) / 20) * 255);
  }
  return sharp(data, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).png({ compressionLevel: 9 }).toBuffer();
}

const CLEAN = {
  manwood: "img/logos/manwood.png",
  "luigi-batani": "img/logos/luigi-batani.png",
  hrt: "img/HRT.jpg",
  eagle: "img/logos/eagle.webp",
};

(async () => {
  const clear = { r: 0, g: 0, b: 0, alpha: 0 };
  const sizes = [16, 32, 48];
  const pngs = await Promise.all(sizes.map(async (size) => ({ size, data: await squareEmblem(size, clear) })));
  fs.writeFileSync(path.join(PUB, "favicon.ico"), ico(pngs));
  fs.writeFileSync(path.join(PUB, "icon.png"), await squareEmblem(512, clear));
  fs.writeFileSync(path.join(PUB, "apple-icon.png"), await squareEmblem(180, { r: 250, g: 248, b: 243, alpha: 1 }));

  fs.mkdirSync(path.join(PUB, "img/logos/clean"), { recursive: true });
  for (const [id, src] of Object.entries(CLEAN)) {
    fs.writeFileSync(path.join(PUB, "img/logos/clean", `${id}.png`), await cleanLogo(path.join(PUB, src)));
  }
  console.log("brand assets written");
})();
