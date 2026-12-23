/* Runs after `next build` (npm "postbuild").
   On Windows, Next's static export writes the prefetch files of a page as folders
   (out/x/__next.a/b/__PAGE__.txt) while the browser asks for one dotted name
   (out/x/__next.a.b.__PAGE__.txt), so every prefetch is a 404: Next converts "/"
   to "." but not "\". This copies each file to the name that is asked for.
   On Linux (Vercel) there are no such folders and nothing happens. */
import { copyFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../out", import.meta.url));
let copied = 0;

/** Copies every file under `dir` to `<parent>/<prefix>.<path inside, dotted>` */
function flatten(dir, parent, prefix) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = `${prefix}.${entry.name}`;
    if (entry.isDirectory()) flatten(join(dir, entry.name), parent, name);
    else {
      copyFileSync(join(dir, entry.name), join(parent, name));
      copied++;
    }
  }
}

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = join(dir, entry.name);
    if (entry.name.startsWith("__next.")) flatten(path, dir, entry.name);
    else walk(path);
  }
}

if (existsSync(out)) walk(out);
if (copied) console.log(`fix-export-segments: ${copied} prefetch files copied`);
