// Generates the home-page export map (FootprintMap):
//   src/data/atlas-map.ts        interactive country / region outlines
//   public/img/atlas-base.svg    land + borders
//   public/img/atlas-shadow.svg  the same land as a flat shadow (3D depth)
//
//   node scripts/build-atlas-map.mjs
//
// Source: world-atlas (Natural Earth, public domain), Natural Earth projection
// centred on 11°E, so the Americas sit on the left and Asia on the right.
// Run once and commit the output; the site ships no map libraries.
import fs from "node:fs";
import { createRequire } from "node:module";
import { feature, merge, mesh } from "topojson-client";
import { geoNaturalEarth1, geoPath } from "d3-geo";

const require = createRequire(import.meta.url);
const world = require("world-atlas/countries-50m.json");
const land110 = require("world-atlas/land-110m.json");
const W = 1400;
const H = 560;
/** The art runs past the frame on every side, so no cut edge shows around it */
const BLEED = { x: 320, top: 170, bottom: 420 };

const projection = geoNaturalEarth1()
  .precision(0) // no curve resampling: neighbours must share exact points
  .rotate([-11, 0])
  .fitExtent([[10, 20], [W - 10, H - 20]], { type: "MultiPoint", coordinates: [[-125, 48], [-118, 15], [150, 45], [143, -12], [20, 70]] });

/* Europe = EU members + UK, Norway, Switzerland; overseas territories dropped */
const EUROPE = ["040", "056", "100", "191", "196", "203", "208", "233", "246", "250", "276", "300", "348", "372", "380", "428", "440", "442", "470", "528", "616", "620", "642", "703", "705", "724", "752", "826", "756", "578"];
/** key, ISO ids, pin [lon, lat] (moved off the capital where pins would touch) */
const ZONES = [
  ["th", ["764"], [100.5, 13.75]],
  ["cn", ["156"], [104, 35]],
  ["tw", ["158"], [121, 23.7]],
  ["mm", ["104"], [96.1, 19.8]],
  ["la", ["418"], [102.6, 18.8]],
  ["kh", ["116"], [104.9, 12.2]],
  ["my", ["458"], [101.9, 4.4]],
  ["sg", ["702"], [103.8, 1.3]],
  ["vn", ["704"], [107.9, 14.6]],
  ["id", ["360"], [108.5, -7]],
  ["jp", ["392"], [138.8, 36.3]],
  ["eu", EUROPE, [8.5, 49.5]],
  ["us", ["840"], [-97, 39]],
];

/** Outlines with many islets: drop the small ones to keep the bundle small */
const BIG = ["id", "eu", "us", "cn"];

const round = (n) => Math.round(n * 10) / 10;
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0) / 2);
/** Douglas–Peucker */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0];
  const [bx, by] = pts[pts.length - 1];
  const len = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const d = len ? Math.abs((by - ay) * x - (bx - ax) * y + bx * ay - by * ax) / len : Math.hypot(x - ax, y - ay);
    if (d > far) { far = d; at = i; }
  }
  if (far <= tol) return [pts[0], pts[pts.length - 1]];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}
/** Projected subpaths of a geometry (already cut at the antimeridian) */
const subpaths = (geo) =>
  (geoPath(projection)(geo) ?? "").split("M").filter(Boolean).map((s) => ({
    closed: s.endsWith("Z"),
    pts: s.replace("Z", "").split("L").map((p) => p.split(",").map(Number)),
  }));
function toPath(geo, tol, minArea) {
  return subpaths(geo)
    .filter((s) => !s.closed || area(s.pts) >= minArea)
    .map(({ pts, closed }) => {
      const p = (tol ? simplify([...pts, ...(closed ? [pts[0]] : [])], tol) : pts).map(([x, y]) => `${round(x)} ${round(y)}`);
      if (closed && tol) p.pop();
      return p.length < 2 ? "" : `M${p.join("L")}${closed ? "Z" : ""}`;
    })
    .join("");
}

/* Simplify the border arcs themselves, once, before building any outline. Two
   neighbours then share the very same line: no slivers or overlaps along a
   border for the mouse to fall into. */
const [kx, ky] = world.transform.scale;
const [ox, oy] = world.transform.translate;
const sgArcs = new Set(world.objects.countries.geometries.find((g) => g.id === "702").arcs.flat(Infinity).map((i) => (i < 0 ? ~i : i)));
world.arcs = world.arcs.map((arc, i) => {
  let x = 0;
  let y = 0;
  const lonLat = arc.map(([dx, dy]) => [(x += dx) * kx + ox, (y += dy) * ky + oy]);
  if (sgArcs.has(i)) return lonLat;
  // simplify() keeps the point arrays it is given, so tag them with their source
  const pts = lonLat.map((p) => Object.assign(projection(p), { src: p }));
  return simplify(pts, 0.3).map((p) => p.src);
});
delete world.transform;

const all = feature(world, world.objects.countries).features;
const mainland = (f) => ({
  type: "MultiPolygon",
  coordinates: (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).filter(([ring]) => {
    const [lon, lat] = ring[0];
    return lon > -25 && lon < 45 && lat > 33 && lat < 72;
  }),
});
const zones = ZONES.map(([key, ids, pin]) => {
  const parts = all.filter((f) => ids.includes(f.id));
  if (parts.length !== ids.length) throw new Error(`${key}: ${parts.length}/${ids.length} outlines found`);
  const d = parts.map((f) => toPath(key === "eu" ? mainland(f) : f, 0, key === "sg" ? 0 : BIG.includes(key) ? 5 : 0.8)).join("");
  return { key, dot: projection(pin).map(round), d };
});

const noAntarctica = (w) => ({
  type: "MultiPolygon",
  coordinates: feature(w, w.objects.land).features.flatMap((f) => (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates])).filter(([ring]) => ring[0][1] > -60),
});
const land = toPath(merge(world, world.objects.countries.geometries.filter((g) => g.id !== "010")), 0, 1.5);
const borders = toPath(mesh(world, world.objects.countries, (a, b) => a !== b), 0, 0);
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-BLEED.x} ${-BLEED.top} ${W + BLEED.x * 2} ${H + BLEED.top + BLEED.bottom}" width="${W + BLEED.x * 2}" height="${H + BLEED.top + BLEED.bottom}">${body}</svg>\n`;
fs.writeFileSync("public/img/atlas-base.svg", svg(`<path d="${land}" fill="#EFE7D4" stroke="#b9a77c" stroke-width=".5" stroke-linejoin="round"/><path d="${borders}" fill="none" stroke="#d3c5a0" stroke-width=".5"/>`));
fs.writeFileSync("public/img/atlas-shadow.svg", svg(`<path d="${toPath(noAntarctica(land110), 0.6, 4)}" fill="#17295e"/>`));
fs.writeFileSync(
  "src/data/atlas-map.ts",
  `// AUTO-GENERATED by scripts/build-atlas-map.mjs — do not edit by hand.
// Source: world-atlas 50m (Natural Earth, public domain).
// Coordinates share one frame with public/img/atlas-base.svg.
// Order = the order of the country bar.

export const ATLAS = { w: ${W}, h: ${H} } as const;
/** Box of the two SVG files in that frame (they bleed past it) */
export const ATLAS_ART = { left: ${-BLEED.x}, top: ${-BLEED.top}, width: ${W + BLEED.x * 2}, height: ${H + BLEED.top + BLEED.bottom} } as const;

export interface AtlasZone {
  key: string;
  /** Pin position (frame px) */
  dot: [number, number];
  /** Outline */
  d: string;
}

export const ATLAS_ZONES: AtlasZone[] = [
${zones.map((z) => `  { key: "${z.key}", dot: [${z.dot.join(", ")}], d: "${z.d}" },`).join("\n")}
];
`,
);
console.log(zones.map((z) => `${z.key} ${z.dot} ${z.d.length}`).join("\n"));
