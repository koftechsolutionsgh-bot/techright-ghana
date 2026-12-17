/** Festive-season decorations (see lib/festive.ts). Purely decorative: hidden from screen readers, never clickable. */

const BULBS = ["#E5251B", "#FFC107", "#22C55E", "#38BDF8", "#F472B6"];

function LightsRow({ n, className }: { n: number; className: string }) {
  const w = 40;
  // A wire that dips between hooks; each bulb hangs from the lowest point of its dip.
  const wire = `M0 1 ${Array.from({ length: n }, (_, i) => `Q${i * w + w / 2} 13 ${(i + 1) * w} 1`).join(" ")}`;
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-full h-5 ${className}`} aria-hidden="true">
      <svg className="absolute inset-x-0 top-0 h-3 w-full" viewBox={`0 0 ${n * w} 14`} preserveAspectRatio="none">
        <path d={wire} fill="none" stroke="#2F333B" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: n }, (_, i) => {
        const c = BULBS[i % BULBS.length];
        return (
          <span key={i} className="absolute top-[5px] flex -translate-x-1/2 flex-col items-center" style={{ left: `${((i + 0.5) / n) * 100}%` }}>
            <span className="h-[3px] w-[5px] rounded-[1px] bg-[#4A505B]" />
            <span className="fest-bulb block h-[10px] w-[7px] rounded-[45%_45%_50%_50%/35%_35%_65%_65%]" style={{ background: c, boxShadow: `0 0 8px 1px ${c}`, animationDelay: `${(i * 0.37) % 1.6}s` }} />
          </span>
        );
      })}
    </div>
  );
}

/** A string of twinkling lights hanging from the bottom edge of the header. Put it inside a positioned element. */
export function FestiveLights() {
  return (
    <>
      <LightsRow n={12} className="md:hidden" />
      <LightsRow n={30} className="hidden md:block" />
    </>
  );
}

export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 52" className={className} aria-hidden="true">
      <path d="M8 40C11 22 24 7 41 7c9 0 15 6 16 15-4-5-9-6-13-3-4 4-1 12 4 21z" fill="#E5251B" />
      <path d="M41 7c9 0 15 6 16 15-4-5-9-6-13-3-2-6-5-9-10-11 2-1 4-1 7-1z" fill="#B91C1C" />
      <rect x="3" y="36" width="54" height="12" rx="6" fill="#fff" />
      <circle cx="57" cy="23" r="6.5" fill="#fff" />
    </svg>
  );
}

function Box({ x, y, w, h, body, ribbon }: { x: number; y: number; w: number; h: number; body: string; ribbon: string }) {
  const lid = Math.max(10, h * 0.2);
  return (
    <g>
      <rect x={x} y={y + lid} width={w} height={h - lid} rx="4" fill={body} />
      <rect x={x} y={y + lid} width={w} height={h - lid} rx="4" fill="#000" opacity=".12" />
      <rect x={x - 5} y={y} width={w + 10} height={lid + 2} rx="4" fill={body} />
      <rect x={x + w / 2 - 6} y={y} width="12" height={h} fill={ribbon} />
      <path d={`M${x + w / 2} ${y}c-20-16-34 2-16 2 6 0 12-1 16-2zm0 0c20-16 34 2 16 2-6 0-12-1-16-2z`} fill={ribbon} />
    </g>
  );
}

/** Stacked presents for the festive banner. */
export function GiftBoxes({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 280 200" className={className} aria-hidden="true">
      <ellipse cx="140" cy="192" rx="120" ry="8" fill="#000" opacity=".25" />
      <Box x={18} y={92} w={120} h={98} body="#E5251B" ribbon="#FFC107" />
      <Box x={150} y={118} w={96} h={72} body="#FFC107" ribbon="#E5251B" />
      <Box x={112} y={40} w={70} h={58} body="#F8FAFC" ribbon="#16A34A" />
    </svg>
  );
}
