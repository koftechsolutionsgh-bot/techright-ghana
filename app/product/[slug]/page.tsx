import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getAllProducts, getProductBySlug, getRelated } from "@/lib/db";
import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, productDescription, productLd, uniqueName } from "@/lib/seo";
import { discountPct, formatGHS } from "@/lib/format";
import ProductGallery from "@/components/ProductGallery";
import Stars from "@/components/Stars";
import ProductPurchase from "@/components/ProductPurchase";
import ProductCard from "@/components/ProductCard";
import { T } from "@/components/I18n";
import CatName from "@/components/CatName";
import { getDepartment } from "@/lib/departments";
import BrandLogo from "@/components/BrandLogo";
import { logoFor } from "@/lib/brands";
import { findCategory } from "@/lib/categoryStore";
import FaqSection from "@/components/FaqSection";
import { faqLd, productFaq } from "@/lib/answers";
import { paystackEnabled } from "@/lib/paystack";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found", robots: { index: false } };
  const title = `${uniqueName(p, await getAllProducts())} – Price in Ghana`, description = productDescription(p);
  const images = p.images?.length ? p.images.slice(0, 1).map((url) => ({ url, alt: p.name })) : undefined;
  return {
    title, description,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { type: "website", title, description, url: `/product/${p.slug}`, ...(images && { images }) },
    twitter: { card: images ? "summary_large_image" : "summary", title, description },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) notFound();
  const related = await getRelated(p);
  const cat = await findCategory(p.category);
  const dept = cat?.dept ? getDepartment(cat.dept) : undefined;
  const faq = productFaq(p, paystackEnabled());
  const off = p.oldPrice > p.price ? discountPct(p.price, p.oldPrice) : 0;

  return (
    <div className="space-y-4">
      <JsonLd data={[
        productLd(p, cat?.label ?? p.category),
        faqLd(faq),
        breadcrumbLd([{ name: "Home", path: "/" }, ...(dept ? [{ name: dept.label, path: `/department/${dept.slug}` }] : []), { name: cat?.label ?? p.category, path: `/category/${p.category}` }, { name: p.name, path: `/product/${p.slug}` }]),
      ]} />
      <nav className="text-xs text-gray-500">
        <Link href="/" className="hover:underline"><T k="home" /></Link> / {dept && <><Link href={`/department/${dept.slug}`} className="hover:underline"><T k={`dept.${dept.slug}`} /></Link> / </>}<Link href={`/category/${p.category}`} className="hover:underline"><CatName slug={p.category} label={cat?.label ?? p.category} /></Link> / <span className="text-gray-800">{p.name}</span>
      </nav>
      <div className="grid gap-6 rounded-card bg-white p-4 shadow-card md:grid-cols-2 md:p-6">
        <ProductGallery product={p} />
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-dark"><BrandLogo brand={p.brand} round pad="p-2" size="h-10 w-10" textClass="" />{logoFor(p.brand) ? <span>{p.brand}</span> : null}</div>
          <h1 className="mt-1 text-xl font-bold text-navy md:text-2xl">{p.name}</h1>
          <Stars rating={p.rating} reviews={p.reviews} className="mt-2" />
          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-bold text-navy">{p.price > 0 ? formatGHS(p.price) : <T k="askPrice" />}</span>
            {off > 0 && <><span className="text-gray-400 line-through">{formatGHS(p.oldPrice)}</span><span className="rounded-md bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand-dark">-{off}%</span></>}
          </div>
          {p.flash && p.left > 0 && <div className="mt-2 text-sm font-medium text-sale"><T k="onlyLeft" vars={{ n: p.left }} /></div>}
          <p className="mt-4 text-sm leading-6 text-gray-600">{p.description}</p>
          <ProductPurchase product={p} />
          <ul className="mt-5 space-y-1 text-xs text-gray-500">
            <li><T k="lineGenuine" /></li>
            <li><T k="lineDelivery" /></li>
            <li><T k="linePay" /></li>
          </ul>
        </div>
      </div>
      {Object.keys(p.specs ?? {}).length > 0 && (
        <section className="rounded-card bg-white p-4 shadow-card md:p-6">
          <h2 className="mb-3 text-lg font-bold text-navy"><T k="specs" /></h2>
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {Object.entries(p.specs).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b py-2 text-sm"><dt className="shrink-0 text-gray-500">{k}</dt><dd className="text-right font-medium text-gray-800">{v}</dd></div>
            ))}
          </dl>
        </section>
      )}
      <FaqSection items={faq} />
      {related.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-navy"><T k="alsoLike" /></h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">{related.map((r) => <ProductCard key={r.id} product={r} />)}</div>
        </section>
      )}
    </div>
  );
}
