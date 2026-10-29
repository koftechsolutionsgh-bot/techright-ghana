import { getAllProducts } from "@/lib/db";
import { getMenuCategories } from "@/lib/categoryStore";
import WishlistView, { type Pick } from "./WishlistView";

export const dynamic = "force-dynamic";

/** One product from every shop category, so an empty wishlist still gives shoppers somewhere to start. */
async function picksPerCategory(): Promise<Pick[]> {
  const [products, categories] = await Promise.all([getAllProducts(), getMenuCategories()]);
  // Prefer something that looks good and can be bought today: a photo, in stock, with a price.
  const score = (p: (typeof products)[number]) => (p.images?.length ? 4 : 0) + (p.left > 0 ? 2 : 0) + (p.price > 0 ? 1 : 0);
  return categories.flatMap((category) => {
    const best = products.filter((p) => p.category === category.slug).sort((a, b) => score(b) - score(a))[0];
    return best ? [{ category, product: best }] : [];
  });
}

export default async function WishlistPage() {
  return <WishlistView picks={await picksPerCategory()} />;
}
