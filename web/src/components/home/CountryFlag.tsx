import React from "react";

/* Simplified national flags drawn as inline SVG (no image files). viewBox 30 x 20 = 3:2. */

function star(cx: number, cy: number, R: number, points = 5, inner = 0.382, rot = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? R : R * inner;
    const a = ((rot + (i * 180) / points) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

const FLAGS: Record<string, React.ReactNode> = {
  CN: (
    <>
      <rect width="30" height="20" fill="#DE2910" />
      <polygon points={star(5, 5, 3)} fill="#FFDE00" />
      <polygon points={star(10, 2, 1)} fill="#FFDE00" />
      <polygon points={star(12, 4, 1)} fill="#FFDE00" />
      <polygon points={star(12, 7, 1)} fill="#FFDE00" />
      <polygon points={star(10, 9, 1)} fill="#FFDE00" />
    </>
  ),
  TW: (
    <>
      <rect width="30" height="20" fill="#FE0000" />
      <rect width="15" height="10" fill="#000095" />
      <polygon points={star(7.5, 5, 3.8, 12, 0.62)} fill="#fff" />
      <circle cx="7.5" cy="5" r="2.1" fill="#000095" />
      <circle cx="7.5" cy="5" r="1.7" fill="#fff" />
    </>
  ),
  JP: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <circle cx="15" cy="10" r="6" fill="#BC002D" />
    </>
  ),
  ID: (
    <>
      <rect width="30" height="10" fill="#E70011" />
      <rect y="10" width="30" height="10" fill="#fff" />
    </>
  ),
  VN: (
    <>
      <rect width="30" height="20" fill="#DA251D" />
      <polygon points={star(15, 10.4, 6)} fill="#FFFF00" />
    </>
  ),
  LA: (
    <>
      <rect width="30" height="20" fill="#CE1126" />
      <rect y="5" width="30" height="10" fill="#002868" />
      <circle cx="15" cy="10" r="4" fill="#fff" />
    </>
  ),
  MM: (
    <>
      <rect width="30" height="20" fill="#FECB00" />
      <rect y="6.67" width="30" height="6.67" fill="#34B233" />
      <rect y="13.33" width="30" height="6.67" fill="#EA2839" />
      <polygon points={star(15, 10.6, 7.2)} fill="#fff" />
    </>
  ),
  KH: (
    <>
      <rect width="30" height="20" fill="#032EA1" />
      <rect y="5" width="30" height="10" fill="#E00025" />
      {/* Angkor Wat, simplified: three towers on a base */}
      <g fill="#fff">
        <rect x="9" y="12.2" width="12" height="1.6" />
        <rect x="10.5" y="10.6" width="9" height="1.6" />
        <path d="M13.6 10.6V8.6l1.4-2.4 1.4 2.4v2z" />
        <path d="M10.9 10.6V9.4l1-1.7 1 1.7v1.2z" />
        <path d="M17.1 10.6V9.4l1-1.7 1 1.7v1.2z" />
      </g>
    </>
  ),
  MY: (
    <>
      <rect width="30" height="20" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect key={i} y={(i * 20) / 14} width="30" height={20 / 14} fill="#CC0001" />
      ))}
      <rect width="15" height={(8 * 20) / 14} fill="#010066" />
      <circle cx="6" cy="5.7" r="3.8" fill="#FFCC00" />
      <circle cx="7.1" cy="5.7" r="3.3" fill="#010066" />
      <polygon points={star(9.8, 5.7, 2.9, 14, 0.55)} fill="#FFCC00" />
    </>
  ),
  SG: (
    <>
      <rect width="30" height="10" fill="#EE2536" />
      <rect y="10" width="30" height="10" fill="#fff" />
      <circle cx="6" cy="5" r="3.6" fill="#fff" />
      <circle cx="7.9" cy="5" r="3.6" fill="#EE2536" />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = ((i * 72 - 90) * Math.PI) / 180;
        return <polygon key={i} points={star(9.2 + 2 * Math.cos(a), 5.1 + 2 * Math.sin(a), 0.85)} fill="#fff" />;
      })}
    </>
  ),
  EU: (
    <>
      <rect width="30" height="20" fill="#003399" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return <polygon key={i} points={star(15 + 6.4 * Math.cos(a), 10 + 6.4 * Math.sin(a), 1.15)} fill="#FFCC00" />;
      })}
    </>
  ),
  US: (
    <>
      <rect width="30" height="20" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect key={i} y={(i * 20) / 13} width="30" height={20 / 13} fill="#B22234" />
      ))}
      <rect width="12" height={(7 * 20) / 13} fill="#3C3B6E" />
      {Array.from({ length: 9 }, (_, r) =>
        Array.from({ length: r % 2 ? 5 : 6 }, (_, c) => (
          <polygon key={`${r}-${c}`} points={star((r % 2 ? 2 : 1) + c * 2, 1.08 * (r + 1), 0.55)} fill="#fff" />
        )),
      )}
    </>
  ),
};

export const FLAG_CODES = Object.keys(FLAGS);

export default function CountryFlag({ code, className }: { code: string; className?: string }) {
  const art = FLAGS[code];
  if (!art) return null;
  return (
    <svg viewBox="0 0 30 20" role="presentation" aria-hidden className={className} preserveAspectRatio="xMidYMid meet">
      {art}
      <rect width="30" height="20" fill="none" stroke="rgba(20,16,10,0.2)" strokeWidth="0.3" />
    </svg>
  );
}
