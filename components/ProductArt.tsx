import type { ArtKind } from "@/lib/types";

/** Simple inline SVG product illustrations, tinted by the product's accent colour. */
export default function ProductArt({ kind, color, className = "" }: { kind: ArtKind; color: string; className?: string }) {
  const dark = "#1c2434";
  const light = "#ffffff";
  let body: React.ReactNode;
  switch (kind) {
    case "laptop":
    case "gaming":
      body = (
        <>
          <rect x="45" y="30" width="110" height="72" rx="6" fill={kind === "gaming" ? "#111827" : dark} />
          <rect x="50" y="35" width="100" height="62" rx="3" fill={kind === "gaming" ? "#7c3aed" : color} opacity={kind === "gaming" ? 0.85 : 1} />
          {kind === "gaming" && <path d="M70 80l20-30 15 20 12-14 18 24z" fill="#f97316" opacity=".8" />}
          {kind === "laptop" && <rect x="58" y="44" width="40" height="5" rx="2" fill={light} opacity=".5" />}
          <path d="M28 106h144l-10 14H38z" fill={color} />
          <rect x="84" y="108" width="32" height="4" rx="2" fill={dark} opacity=".25" />
          {kind === "gaming" && <rect x="38" y="118" width="124" height="2" fill="#f97316" />}
        </>
      );
      break;
    case "headphones":
      body = (
        <>
          <path d="M55 95V80a45 45 0 0 1 90 0v15" fill="none" stroke={dark} strokeWidth="9" strokeLinecap="round" />
          <rect x="42" y="88" width="26" height="42" rx="12" fill={color} />
          <rect x="132" y="88" width="26" height="42" rx="12" fill={color} />
          <rect x="48" y="96" width="8" height="26" rx="4" fill={light} opacity=".35" />
        </>
      );
      break;
    case "keyboard":
      body = (
        <>
          <rect x="22" y="55" width="156" height="68" rx="9" fill={dark} />
          {[0, 1, 2, 3].map((r) =>
            Array.from({ length: r === 3 ? 7 : 11 }).map((_, c) => (
              <rect key={`${r}-${c}`} x={(r === 3 ? 48 : 31) + c * (r === 3 ? 15 : 13.2)} y={62 + r * 14} width={r === 3 ? (c === 3 ? 12 : 12) : 10.5} height="10" rx="2" fill={color} opacity={0.9 - r * 0.1} />
            )),
          )}
        </>
      );
      break;
    case "ssd":
      body = (
        <>
          <rect x="50" y="42" width="100" height="78" rx="14" fill={color} />
          <rect x="60" y="52" width="80" height="12" rx="4" fill={light} opacity=".3" />
          <rect x="88" y="98" width="24" height="9" rx="2" fill={dark} />
          <circle cx="68" cy="105" r="4" fill="#22c55e" />
        </>
      );
      break;
    case "backpack":
      body = (
        <>
          <path d="M82 40a18 18 0 0 1 36 0" fill="none" stroke={dark} strokeWidth="7" />
          <rect x="52" y="40" width="96" height="88" rx="26" fill={color} />
          <rect x="68" y="82" width="64" height="34" rx="10" fill={dark} opacity=".25" />
          <rect x="72" y="58" width="56" height="14" rx="7" fill={light} opacity=".3" />
          <rect x="96" y="90" width="8" height="12" rx="3" fill={light} opacity=".6" />
        </>
      );
      break;
    case "monitor":
      body = (
        <>
          <rect x="35" y="30" width="130" height="80" rx="7" fill={dark} />
          <rect x="41" y="36" width="118" height="66" rx="3" fill={color} />
          <path d="M45 95l30-30 22 22 16-14 32 22z" fill={light} opacity=".25" />
          <rect x="92" y="110" width="16" height="12" fill={dark} />
          <rect x="72" y="122" width="56" height="6" rx="3" fill={dark} />
        </>
      );
      break;
    case "mouse":
      body = (
        <>
          <path d="M100 30c-28 0-38 22-38 48v22c0 22 16 34 38 34s38-12 38-34V78c0-26-10-48-38-48z" fill={color} />
          <path d="M100 30v44M62 74h76" stroke={dark} strokeWidth="3" opacity=".6" />
          <rect x="96" y="46" width="8" height="16" rx="4" fill={light} opacity=".8" />
        </>
      );
      break;
    case "webcam":
      body = (
        <>
          <circle cx="100" cy="68" r="38" fill={dark} />
          <circle cx="100" cy="68" r="26" fill={color} />
          <circle cx="100" cy="68" r="12" fill="#0f172a" />
          <circle cx="94" cy="62" r="4" fill={light} opacity=".6" />
          <path d="M82 106h36v14H82z" fill={dark} />
          <rect x="68" y="120" width="64" height="7" rx="3" fill={dark} />
        </>
      );
      break;
    case "charger":
      body = (
        <>
          <rect x="68" y="38" width="64" height="62" rx="12" fill={color} />
          <rect x="84" y="24" width="8" height="16" rx="2" fill={dark} />
          <rect x="108" y="24" width="8" height="16" rx="2" fill={dark} />
          <rect x="88" y="62" width="24" height="9" rx="4" fill={dark} />
          <path d="M100 100v14c0 10 20 10 20 22" fill="none" stroke={dark} strokeWidth="5" strokeLinecap="round" />
        </>
      );
      break;
    case "dock":
      body = (
        <>
          <rect x="30" y="68" width="140" height="38" rx="10" fill={color} />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={44 + i * 24} y="82" width="16" height="9" rx="2" fill={dark} />
          ))}
          <circle cx="156" cy="76" r="2.5" fill="#22c55e" />
        </>
      );
      break;
    case "stand":
      body = (
        <>
          <path d="M45 100l95-48 8 14-95 48z" fill={color} />
          <path d="M60 128l30-24M120 118l22-30" stroke={dark} strokeWidth="7" strokeLinecap="round" />
          <rect x="40" y="124" width="120" height="7" rx="3" fill={dark} />
        </>
      );
      break;
    case "tablet":
      body = (
        <>
          <rect x="45" y="28" width="110" height="100" rx="12" fill={dark} />
          <rect x="52" y="35" width="96" height="86" rx="6" fill={color} />
          <circle cx="100" cy="78" r="18" fill={light} opacity=".25" />
        </>
      );
      break;
    case "desktop":
      body = (
        <>
          <rect x="30" y="26" width="70" height="100" rx="7" fill={dark} />
          <rect x="38" y="36" width="54" height="8" rx="3" fill={color} />
          <rect x="38" y="50" width="54" height="3" rx="1.5" fill={light} opacity=".3" />
          <circle cx="65" cy="106" r="7" fill={color} />
          <rect x="112" y="40" width="64" height="44" rx="5" fill={dark} />
          <rect x="116" y="44" width="56" height="36" rx="2" fill={color} />
          <rect x="138" y="84" width="12" height="10" fill={dark} />
          <rect x="126" y="94" width="36" height="5" rx="2.5" fill={dark} />
        </>
      );
      break;
    case "printer":
      body = (
        <>
          <rect x="62" y="22" width="76" height="30" rx="3" fill={light} stroke={dark} strokeOpacity=".25" />
          <rect x="30" y="50" width="140" height="56" rx="10" fill={dark} />
          <rect x="40" y="58" width="42" height="8" rx="3" fill={color} />
          <rect x="58" y="94" width="84" height="32" rx="3" fill={light} stroke={dark} strokeOpacity=".25" />
          <rect x="66" y="104" width="52" height="3" rx="1.5" fill={dark} opacity=".3" />
          <rect x="66" y="112" width="40" height="3" rx="1.5" fill={dark} opacity=".3" />
        </>
      );
      break;
    case "box":
      body = (
        <>
          <path d="M100 26l56 26v52l-56 26-56-26V52z" fill={color} />
          <path d="M100 26l56 26-56 26-56-26z" fill={light} opacity=".3" />
          <path d="M100 78v52" stroke={dark} strokeOpacity=".3" strokeWidth="3" />
          <rect x="70" y="60" width="26" height="10" rx="3" fill={light} opacity=".5" transform="rotate(26 83 65)" />
        </>
      );
      break;
    case "giftcard":
      body = (
        <>
          <rect x="32" y="40" width="136" height="88" rx="12" fill={color} />
          <rect x="32" y="62" width="136" height="14" fill={light} opacity=".25" />
          <path d="M76 48l24 24 24-24" fill="none" stroke={light} strokeWidth="5" />
          <circle cx="100" cy="102" r="10" fill="#fff" opacity=".85" />
        </>
      );
      break;
  }
  return (
    <svg viewBox="0 0 200 150" className={className} role="img" aria-hidden="true">
      <ellipse cx="100" cy="136" rx="62" ry="6" fill="#000" opacity=".08" />
      {body}
    </svg>
  );
}
