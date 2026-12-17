import { getCatalogue } from "@/lib/db";
import { listCategories } from "@/lib/categoryStore";
import { requireStaff } from "@/lib/admin/session";
import { Card, Notice, PageHeader, btn, btnDanger, btnGhost, input, label, one } from "@/components/admin/ui";
import { ExternalIcon, TrashIcon } from "@/components/admin/Icons";
import { can } from "@/lib/admin/perms";
import Link from "next/link";
import { createCategoryAction, categoryOpAction } from "../category-actions";
import { purgeCategoriesAction } from "../delete-actions";
import { DEPARTMENTS, getDepartment, groupByDept, guessDept } from "@/lib/departments";

export const dynamic = "force-dynamic";

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff("categories.manage");
  const sp = await searchParams;
  const [cats, { products, source }] = await Promise.all([listCategories(), getCatalogue()]);
  const count = (slug: string) => products.filter((p) => p.category === slug).length;
  const groups = groupByDept(cats);
  const op = (slug: string, name: string, text: string, danger = false, disabled = false) => (
    <form action={categoryOpAction}>
      <input type="hidden" name="slug" value={slug} /><input type="hidden" name="op" value={name} />
      <button disabled={disabled} className={`${danger ? btnDanger : btnGhost} !px-3.5 !py-1.5 text-[13px] ${disabled ? "cursor-not-allowed opacity-40" : ""}`}>{text}</button>
    </form>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Categories" sub={`${cats.length} categories in ${groups.length} departments. Customers pick a department first, then a category inside it. You file products under categories.`} />
      <Notice ok={one(sp.ok)} err={one(sp.err)} />
      {source === "wc" && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">Products come from WooCommerce right now, so a product's category is set there. You can still manage the menu list here.</p>}

      <Card title="Add a category">
        <form action={createCategoryAction} className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
          <div><label className={label} htmlFor="new-label">Category name</label><input id="new-label" name="label" required minLength={2} maxLength={40} placeholder="e.g. Printers & Scanners" className={input} /></div>
          <div>
            <label className={label} htmlFor="new-dept">Department</label>
            <select id="new-dept" name="dept" defaultValue="" className={input}>
              <option value="">Automatic (from the name)</option>
              {DEPARTMENTS.map((d) => <option key={d.slug} value={d.slug}>{d.label}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 pb-2.5 text-sm font-medium"><input type="checkbox" name="visible" defaultChecked className="h-4 w-4 accent-[#FFC107]" />Show in shop menus</label>
          <button className={btn}>Create category</button>
        </form>
        <p className="mt-2 text-[12px] text-gray-500">The web address is made from the name and can&apos;t be changed later, so renaming never breaks a link. &ldquo;Automatic&rdquo; puts the category in the department its name suggests (a name with &ldquo;UPS&rdquo; goes to Power &amp; UPS); you can change it below at any time.</p>
      </Card>

      {groups.map(({ dept, cats: group }) => (
      <Card key={dept.slug} title={`${dept.label} · ${group.length}`}>
        <ul className="divide-y divide-gray-100">
          {group.map((c, i) => {
            const n = count(c.slug), guess = getDepartment(guessDept(c.slug, c.label))!;
            return (
              <li key={c.slug} className="space-y-3 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0">
                    <b className="text-[15px]">{c.label}</b>
                    <span className="ml-2 text-[12px] text-gray-500">/category/{c.slug}</span>
                  </span>
                  <span className="flex items-center gap-2 text-[12px] font-bold">
                    <Link href={`/suntech/inventory?cat=${c.slug}`} className="rounded-full bg-gray-100 px-3 py-1 text-gray-700 transition hover:bg-gray-200">{n} product{n === 1 ? "" : "s"}</Link>
                    <a href={`/category/${c.slug}`} target="_blank" rel="noopener noreferrer" title="View this category on the live shop" aria-label={`View ${c.label} on the live shop`} className="grid h-7 w-7 place-items-center rounded-full bg-gray-100 text-gray-500 transition hover:bg-gray-200 hover:text-ink"><ExternalIcon className="h-3.5 w-3.5" /></a>
                    <span className={`rounded-full px-3 py-1 ${c.visible ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-600"}`}>{c.visible ? "In menus" : "Hidden"}</span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <form action={categoryOpAction} className="flex items-center gap-2">
                    <input type="hidden" name="slug" value={c.slug} /><input type="hidden" name="op" value="rename" />
                    <input name="label" defaultValue={c.label} required minLength={2} maxLength={40} aria-label={`New name for ${c.label}`} className="w-52 rounded-full border border-gray-200 bg-gray-50/70 px-3.5 py-1.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/25" />
                    <button className={`${btnGhost} !px-3.5 !py-1.5 text-[13px]`}>Rename</button>
                  </form>
                  {op(c.slug, c.visible ? "hide" : "show", c.visible ? "Hide from menus" : "Show in menus")}
                  <form action={categoryOpAction} className="flex items-center gap-2">
                    <input type="hidden" name="slug" value={c.slug} /><input type="hidden" name="op" value="dept" />
                    <select name="dept" defaultValue={c.dept && getDepartment(c.dept) ? c.dept : ""} aria-label={`Department for ${c.label}`} className="w-56 rounded-full border border-gray-200 bg-gray-50/70 px-3.5 py-1.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/25">
                      <option value="">Automatic: {guess.label}</option>
                      {DEPARTMENTS.map((d) => <option key={d.slug} value={d.slug}>{d.label}</option>)}
                    </select>
                    <button className={`${btnGhost} !px-3.5 !py-1.5 text-[13px]`}>Move</button>
                  </form>
                  {op(c.slug, "up", "↑ Up", false, i === 0)}
                  {op(c.slug, "down", "↓ Down", false, i === group.length - 1)}
                  {op(c.slug, "delete", "Delete", true, n > 0)}
                </div>
                {n > 0 && <p className="text-[12px] text-gray-500">To delete this category, first move its {n} product{n === 1 ? "" : "s"} to another category.</p>}
              </li>
            );
          })}
        </ul>
      </Card>
      ))}

      {can(staff, "inventory.bulkdelete") && cats.length + products.length > 0 && (
        <Card title="Danger zone" className="ring-2 !ring-red-100">
          <form action={purgeCategoriesAction} className="space-y-3">
            <p className="text-sm text-gray-600">Only the Owner sees this. A copy of everything deleted is saved in the audit log, and orders already placed keep their own record.</p>
            <fieldset className="space-y-2 text-sm">
              <label className="flex items-start gap-2.5 font-medium"><input type="radio" name="mode" value="categories" required className="mt-0.5 h-4 w-4 accent-red-600" /><span>Delete all {cats.length} categories <span className="font-normal text-gray-500">(only works when no product is filed under one)</span></span></label>
              <label className="flex items-start gap-2.5 font-medium"><input type="radio" name="mode" value="everything" required className="mt-0.5 h-4 w-4 accent-red-600" /><span>Delete all {products.length} products <b>and</b> all {cats.length} categories <span className="font-normal text-gray-500">(empties the shop completely)</span></span></label>
            </fieldset>
            <div className="max-w-xs"><label className={label} htmlFor="phrase">Type DELETE ALL to confirm</label><input id="phrase" name="phrase" autoComplete="off" required className={input} /></div>
            <button className={btnDanger}><TrashIcon className="h-4 w-4" />Delete</button>
          </form>
        </Card>
      )}
    </div>
  );
}
