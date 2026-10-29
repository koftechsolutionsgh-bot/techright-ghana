import { Star } from "./Icons";

export default function Stars({ rating, reviews, className = "" }: { rating: number; reviews?: number; className?: string }) {
  return (
    <div className={`flex items-center gap-0.5 ${className}`} aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} fill={Math.max(0, Math.min(1, rating - (i - 1)))} />
      ))}
      {reviews !== undefined && <span className="ml-1 text-[11px] text-gray-500">({reviews.toLocaleString("en-GH")})</span>}
    </div>
  );
}
