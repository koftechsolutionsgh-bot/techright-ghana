"use client";
import { catName } from "@/lib/categories";
import { useT } from "./I18n";

/** A category's display name: translated for built-in categories, as typed in the admin for new ones. */
export default function CatName({ slug, label }: { slug: string; label: string }) {
  const t = useT();
  return <>{catName(slug, label, t)}</>;
}
