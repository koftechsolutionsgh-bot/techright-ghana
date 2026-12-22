import Link from "next/link";
import { requireStaff } from "@/lib/admin/session";
import { listCustomers, usesApp, usesWeb, type Customer } from "@/lib/customers";
import { can } from "@/lib/admin/perms";
import { Avatar, Card, PageHeader, input, btn, btnGhost, money, one } from "@/components/admin/ui";
import { SearchIcon } from "@/components/admin/Icons";
import { ago, ClientBadges } from "./bits";

export const dynamic = "force-dynamic";
const PER_PAGE = 50;

type View = "all" | "app" | "web" | "both";
const VIEWS: { id: View; label: string; test: (c: Customer) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "app", label: "App", test: usesApp },
  { id: "web", label: "Website", test: usesWeb },
  { id: "both", label: "Both", test: (c) => usesApp(c) && usesWeb(c) },
];

/** Every customer account, on the website and in the app, with search and filters. Each row opens the customer. */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff("customers.view");
  const sp = await searchParams;
  const q = (one(sp.q) ?? "").trim().slice(0, 100);
  const view = VIEWS.find((v) => v.id === one(sp.view)) ?? VIEWS[0];
  const all = await listCustomers();

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const digits = q.replace(/\D/g, "");
  const matches = (c: Customer) => {
    if (!words.length) return true;
    const hay = `${c.name} ${c.email}`.toLowerCase();
    // Phone numbers are stored as +233…: "024 098 6467" and "240986467" both find +233240986467.
    return words.every((w) => hay.includes(w)) || (digits.length >= 4 && c.phone.replace(/\D/g, "").includes(digits.replace(/^0/, "")));
  };
  const searched = all.filter(matches);
  const shown = searched.filter(view.test);
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(one(sp.page)) || 1));
  const rows = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const href = (p: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const merged: Record<string, string | number | undefined> = { q: q || undefined, view: view.id === "all" ? undefined : view.id, ...p };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && !(k === "page" && String(v) === "1")) u.set(k, String(v));
    const s = u.toString();
    return `/suntech/customers${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Customers" sub={`${all.length} account${all.length === 1 ? "" : "s"} on the website and in the app. Open a customer to see their orders and send them a message.`} right={
        can(staff, "messages.broadcast") ? <Link href={`/suntech/customers/message${view.id === "web" ? "?to=web" : ""}`} className={btn}>Message a group</Link> : undefined
      } />

      <form className="flex gap-2" role="search">
        {view.id !== "all" && <input type="hidden" name="view" value={view.id} />}
        <label className="relative flex-1">
          <span className="sr-only">Search customers</span>
          <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input name="q" defaultValue={q} placeholder="Name, email or phone" className={`${input} ps-10`} />
        </label>
        <button className={btnGhost}>Search</button>
      </form>

      <div className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <Link key={v.id} href={href({ view: v.id === "all" ? undefined : v.id, page: undefined })} aria-current={v.id === view.id ? "page" : undefined} className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${v.id === view.id ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>
            {v.label} ({searched.filter(v.test).length})
          </Link>
        ))}
      </div>

      <Card>
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">{q ? `No customer matches “${q}”.` : "No customers here yet."}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {rows.map((c) => (
              <li key={c.id}>
                <Link href={`/suntech/customers/${c.id}`} className="flex items-center gap-3.5 rounded-2xl px-2 py-3 transition hover:bg-gray-50">
                  <Avatar name={c.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <b className="truncate text-sm">{c.name}</b>
                      <ClientBadges c={c} />
                    </span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-gray-500">{[c.email, c.phone].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="hidden shrink-0 text-end text-[12px] text-gray-500 sm:block">
                    <span className="block font-semibold text-ink">{c.orders} order{c.orders === 1 ? "" : "s"}{c.spent > 0 ? ` · ${money(c.spent)}` : ""}</span>
                    {c.lastActive ? `Active ${ago(c.lastActive)}` : `Joined ${ago(c.createdAt)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Pages">
          {page > 1 ? <Link href={href({ page: page - 1 })} className={btnGhost}>← Newer</Link> : <span />}
          <span className="text-gray-500">Page {page} of {pages}</span>
          {page < pages ? <Link href={href({ page: page + 1 })} className={btnGhost}>Older →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
