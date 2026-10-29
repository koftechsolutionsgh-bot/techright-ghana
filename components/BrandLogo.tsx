import { logoFor } from "@/lib/brands";

/** The brand's logo when we have it, otherwise its name. `round` puts the logo in a white circle. */
export default function BrandLogo({ brand, className = "h-5", textClass = "", round = false, size = "h-8 w-8", pad = "p-1.5" }: { brand: string; className?: string; textClass?: string; round?: boolean; size?: string; pad?: string }) {
  const src = logoFor(brand);
  if (!src) return <span className={textClass}>{brand}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={src} alt={brand} className={round ? "block h-full w-full object-contain" : `w-auto object-contain ${className}`} />;
  return round ? <span className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-white ${pad} shadow-sm ring-1 ring-black/10 ${size}`}>{img}</span> : img;
}
