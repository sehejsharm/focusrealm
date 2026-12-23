import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { team } from "@/lib/content";
import { site } from "@/lib/site";
import { teamPhoto } from "@/lib/team-photos";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
/** Needed by the plain-file build for Cloudflare. */
export const dynamic = "force-static";

export function generateStaticParams() {
  return team.map((person) => ({ slug: person.slug }));
}

export const alt = `Focus Realm founding team profile`;

/**
 * The founder's portrait as a data URI, or undefined to fall back to the
 * monogram. Satori cannot fetch a URL during a static build, so the file is
 * read off disk and inlined; at ~70KB a portrait sits well inside the 500KB
 * budget an ImageResponse bundle has.
 *
 * Only formats Satori rasterises are inlined. A format it cannot decode would
 * produce a broken card, which is worse than the monogram it replaces.
 */
const OG_IMAGE_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

async function portraitDataUri(slug: string) {
  const publicPath = teamPhoto(slug);
  if (!publicPath) return undefined;

  const mime = OG_IMAGE_TYPES[path.extname(publicPath).toLowerCase()];
  if (!mime) return undefined;

  try {
    const file = await readFile(path.join(process.cwd(), "public", publicPath));
    return `data:${mime};base64,${file.toString("base64")}`;
  } catch {
    return undefined;
  }
}

/** Profile card — params is a Promise in Next 16. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const person = team.find((entry) => entry.slug === slug);
  const portrait = await portraitDataUri(slug);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#f4f5fb",
          color: "#0f1222",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -240,
            right: -60,
            width: 820,
            height: 600,
            background: "radial-gradient(circle, rgba(42,91,215,0.45) 0%, rgba(244,245,251,0) 70%)",
            display: "flex",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 52,
              height: 52,
              borderRadius: 14,
              border: "3px solid #2a5bd7",
              background: "#ffffff",
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            <span>F</span>
            <span style={{ color: "#2a5bd7" }}>R</span>
          </div>
          <div style={{ display: "flex", fontSize: 21, letterSpacing: 2, color: "#3d4256" }}>
            {site.name.toUpperCase()}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", gap: 44 }}>
          {portrait ? (
            <img
              src={portrait}
              alt=""
              width={168}
              height={168}
              style={{
                width: 168,
                height: 168,
                borderRadius: 40,
                border: "2px solid rgba(42,91,215,0.4)",
                objectFit: "cover",
                flexShrink: 0,
              }}
            />
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 168,
                height: 168,
                borderRadius: 40,
                border: "2px solid rgba(42,91,215,0.4)",
                background: "linear-gradient(145deg, rgba(42,91,215,0.34) 0%, rgba(30,71,184,0.25) 100%)",
                fontSize: 62,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {person?.initials ?? "FR"}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 800 }}>
            <div style={{ fontSize: 66, fontWeight: 700, letterSpacing: -2.4, lineHeight: 1.04 }}>
              {person?.name ?? site.name}
            </div>
            <div style={{ marginTop: 14, fontSize: 30, color: "#2a5bd7", lineHeight: 1.2 }}>
              {person?.role ?? "Software for education and hospitality"}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, fontSize: 17, letterSpacing: 1.4 }}>
          {(person?.focus ?? ["Service execution"]).slice(0, 4).map((focus) => (
            <div
              key={focus}
              style={{
                display: "flex",
                padding: "10px 18px",
                borderRadius: 999,
                border: "1px solid rgba(42,91,215,0.26)",
                color: "#1e47b8",
              }}
            >
              {focus}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
