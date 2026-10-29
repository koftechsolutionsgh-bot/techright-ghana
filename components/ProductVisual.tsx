import type { ArtKind } from "@/lib/types";
import ProductArt from "./ProductArt";

/** Shows the product photo when one exists, otherwise the SVG illustration. */
export default function ProductVisual({ image, art, color, alt = "", className = "", pad = "p-2" }: { image?: string; art: ArtKind; color: string; alt?: string; className?: string; pad?: string }) {
  if (!image) return <ProductArt kind={art} color={color} className={`${pad} ${className}`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image} alt={alt} loading="lazy" className={`object-contain mix-blend-multiply ${className}`} />;
}
