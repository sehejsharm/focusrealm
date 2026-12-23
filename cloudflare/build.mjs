#!/usr/bin/env node
/**
 * Builds the site as plain files in out/ for Cloudflare, then writes the
 * redirects and headers from next.config.ts in Cloudflare's own format, so
 * both hosts always follow the same rules.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
// Branches other than the live one are kept out of search engines, as on Vercel.
const live = (process.env.WORKERS_CI_BRANCH ?? "main") === "main";
const env = { ...process.env, STATIC_EXPORT: "1", VERCEL_ENV: live ? "production" : "preview" };
fs.rmSync(path.join(root, "out"), { recursive: true, force: true });

// These need a server, which a plain-file build can't include. They are put back even if the build fails.
const SERVER_ONLY = ["app/api", "cloudflare/worker.ts"];
const aside = path.join(root, ".cloudflare-aside");
const asidePath = (file) => path.join(aside, file.replaceAll("/", "__"));
fs.mkdirSync(aside, { recursive: true });
try {
  for (const file of SERVER_ONLY) fs.renameSync(path.join(root, file), asidePath(file));
  execFileSync("npm", ["run", "build"], { cwd: root, env, stdio: "inherit" });
} finally {
  for (const file of SERVER_ONLY) if (fs.existsSync(asidePath(file))) fs.renameSync(asidePath(file), path.join(root, file));
  fs.rmdirSync(aside);
}

const { redirects, headers } = JSON.parse(fs.readFileSync(path.join(root, ".next/routes-manifest.json"), "utf8"));

const rules = redirects.filter((r) => !r.internal).map((r) => {
  if (r.has || r.missing || /[:()*]/.test(r.source)) throw new Error(`Redirect ${r.source} can't be expressed in _redirects`);
  return `${r.source} ${r.destination} ${r.statusCode}`;
});
fs.writeFileSync(path.join(root, "out/_redirects"), `${rules.join("\n")}\n`);

const blocks = headers.map(({ source, headers: list }) => {
  const url = source.replace("/:path*", "/*");
  if (/[()?]|:/.test(url)) throw new Error(`Header rule ${source} can't be expressed in _headers`);
  return `${url}\n${list.map((h) => `  ${h.key}: ${h.value}`).join("\n")}`;
});
blocks.push("/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable");
// Share images are saved without a file extension, so Cloudflare has to be told what they are.
for (const file of fs.readdirSync(path.join(root, "out"), { recursive: true })) {
  if (path.basename(file).startsWith("opengraph-image")) blocks.push(`/${file}\n  Content-Type: image/png`);
}
fs.writeFileSync(path.join(root, "out/_headers"), `${blocks.join("\n\n")}\n`);
console.log(`✓ cloudflare: ${rules.length} redirects and ${blocks.length} header rules written to out/`);
