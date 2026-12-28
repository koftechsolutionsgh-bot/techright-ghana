import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getProductsByCategory } from "@/lib/db";
import { findCategory } from "@/lib/categoryStore";
import CatName from "@/components/CatName";
import ProductListing, { RawParams } from "@/components/ProductListing";
import CategorySidebar from "@/components/CategorySidebar";
import { T } from "@/components/I18n";
import BudgetChips from "@/components/BudgetChips";
import { COLLECTIONS, STUDENT_BUDGET } from "@/lib/collections";
import { formatGHS } from "@/lib/format";
import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, itemListLd } from "@/lib/seo";
import AdSpace from "@/components/AdSpace";
import FaqSection from "@/components/FaqSection";
import { faqLd, listingFaq, listingMeta } from "@/lib/answers";
import { paystackEnabled } from "@/lib/paystack";
import { getDepartment } from "@/lib/departments";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const cat = await findCategory(slug);
  if (!cat) return { title: "Category not found", robots: { index: false } };
  const products = await getProductsByCategory(slug);
  const { title, description } = listingMeta(slug, cat.label, products);
  // Filtered and sorted views (?min=, ?sort=) all point search engines at the plain category address.
  return { title, description, alternates: { canonical: `/category/${slug}` } };
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<RawParams> }) {
  const { slug } = await params;
  const cat = await findCategory(slug);
  if (!cat) notFound();
  const products = await getProductsByCategory(slug);
  const raw = await searchParams;
  const faq = listingFaq(slug, cat.label, products, paystackEnabled());
  // Collections open in the order that suits them (biggest savings, cheapest first) until the shopper picks another.
  const sort = COLLECTIONS[slug]?.sort;
  const listParams = sort && !raw.sort ? { ...raw, sort } : raw;
  const dept = cat.dept ? getDepartment(cat.dept) : undefined;
  return (
    <div>
      <JsonLd data={[breadcrumbLd([{ name: "Home", path: "/" }, ...(dept ? [{ name: dept.label, path: `/department/${dept.slug}` }] : []), { name: cat.label, path: `/category/${slug}` }]), itemListLd(cat.label, products), ...(faq.length ? [faqLd(faq)] : [])]} />
      <nav className="mb-3 text-xs text-gray-500"><Link href="/" className="hover:underline"><T k="home" /></Link> / {dept && <><Link href={`/department/${dept.slug}`} className="hover:underline"><T k={`dept.${dept.slug}`} /></Link> / </>}<span className="text-gray-800"><CatName slug={cat.slug} label={cat.label} /></span></nav>
      <h1 className={`${COLLECTIONS[slug] ? "mb-1" : "mb-4"} text-2xl font-bold text-ink`}><CatName slug={cat.slug} label={cat.label} /></h1>
      {COLLECTIONS[slug] && <p className="mb-4 max-w-3xl text-sm text-gray-500"><T k={`colSub.${slug}`} vars={{ budget: formatGHS(STUDENT_BUDGET) }} /></p>}
      <BudgetChips path={`/category/${slug}`} prices={products.map((p) => p.price)} params={raw} />
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <CategorySidebar active={slug} className="hidden lg:block lg:self-start" />
        <ProductListing products={products} params={listParams} daily={sort === "daily"} />
      </div>
      <FaqSection items={faq} className="mt-6" />
      {products.length > 0 && <AdSpace page={`/category/${slug}`} />}
    </div>
  );
}
