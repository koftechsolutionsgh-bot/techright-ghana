import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getAllProducts } from "@/lib/db";
import { getDepartmentCategories } from "@/lib/categoryStore";
import CatName from "@/components/CatName";
import ProductListing, { RawParams } from "@/components/ProductListing";
import CategorySidebar from "@/components/CategorySidebar";
import { T } from "@/components/I18n";
import BudgetChips from "@/components/BudgetChips";
import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, itemListLd } from "@/lib/seo";
import AdSpace from "@/components/AdSpace";
import FaqSection from "@/components/FaqSection";
import { faqLd, listingFaq, listingMeta } from "@/lib/answers";
import { paystackEnabled } from "@/lib/paystack";

/** A department with every product filed under its categories (hidden categories' products are still for sale). */
async function load(slug: string) {
  const d = await getDepartmentCategories(slug);
  if (!d) return null;
  const products = (await getAllProducts()).filter((p) => d.slugs.has(p.category));
  return { ...d, products };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) return { title: "Department not found", robots: { index: false } };
  const { title, description } = listingMeta(`department/${slug}`, d.dept.label, d.products);
  return { title, description, alternates: { canonical: `/department/${slug}` } };
}

/** "View all" for a department: its categories as quick links on top, then all of its products. */
export default async function DepartmentPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<RawParams> }) {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  const raw = await searchParams;
  const faq = listingFaq(`department/${slug}`, d.dept.label, d.products, paystackEnabled());
  const count = (cat: string) => d.products.filter((p) => p.category === cat).length;
  return (
    <div>
      <JsonLd data={[breadcrumbLd([{ name: "Home", path: "/" }, { name: d.dept.label, path: `/department/${slug}` }]), itemListLd(d.dept.label, d.products), ...(faq.length ? [faqLd(faq)] : [])]} />
      <nav className="mb-3 text-xs text-gray-500"><Link href="/" className="hover:underline"><T k="home" /></Link> / <span className="text-gray-800"><T k={`dept.${slug}`} /></span></nav>
      <h1 className="mb-3 text-2xl font-bold text-ink"><T k={`dept.${slug}`} /></h1>
      {d.menu.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {d.menu.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`} className="shrink-0 rounded-full bg-white px-3.5 py-2 text-[13px] text-gray-700 shadow-card ring-1 ring-black/5 transition hover:bg-brand-light hover:text-brand-dark hover:ring-brand">
              <CatName slug={c.slug} label={c.label} /> <span className="text-gray-400">{count(c.slug)}</span>
            </Link>
          ))}
        </div>
      )}
      <BudgetChips path={`/department/${slug}`} prices={d.products.map((p) => p.price)} params={raw} />
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <CategorySidebar activeDept={slug} className="hidden lg:block lg:self-start" />
        <ProductListing products={d.products} params={raw} />
      </div>
      <FaqSection items={faq} className="mt-6" />
      {d.products.length > 0 && <AdSpace page={`/department/${slug}`} />}
    </div>
  );
}
