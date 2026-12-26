/**
 * What staff may do. Each person has one role. Owner can do everything; the other built-in roles start from the
 * defaults below, and the owner can change them or add roles of their own on the Staff page (see lib/admin/roles.ts).
 * Every page and server action checks a permission; hiding a button is never the only guard.
 */
export type Perm =
  | "orders.view" | "orders.update" | "orders.markpaid" | "orders.cancel"
  | "inventory.view" | "inventory.edit" | "inventory.delete" | "inventory.bulkdelete" | "categories.manage" | "audit.view" | "staff.manage" | "chats.view" | "messages.reply" | "messages.broadcast"
  | "customers.view" | "security.view";

/** The tick boxes on a role's page, in plain words. */
export const PERM_GROUPS: { title: string; items: { perm: Perm; label: string; hint?: string }[] }[] = [
  { title: "Orders", items: [
    { perm: "orders.view", label: "See orders" },
    { perm: "orders.update", label: "Move orders along", hint: "Confirm, pack, send out, mark delivered" },
    { perm: "orders.markpaid", label: "Mark orders as paid" },
    { perm: "orders.cancel", label: "Cancel orders" },
  ] },
  { title: "Stock", items: [
    { perm: "inventory.view", label: "See stock" },
    { perm: "inventory.edit", label: "Add and edit products", hint: "Prices, stock counts, pictures, specifications" },
    { perm: "inventory.delete", label: "Delete a product" },
    { perm: "categories.manage", label: "Manage categories" },
    { perm: "inventory.bulkdelete", label: "Delete in bulk", hint: "A whole category, or everything at once" },
  ] },
  { title: "Customers", items: [
    { perm: "customers.view", label: "See customer accounts", hint: "Names, emails, phones, app or website, orders" },
    { perm: "messages.reply", label: "Read and answer customer messages", hint: "Also message any customer from their account page" },
    { perm: "chats.view", label: "Read AI assistant chats" },
    { perm: "messages.broadcast", label: "Send to many customers at once", hint: "Product recommendations, and group messages to app or website users" },
  ] },
  { title: "Records and team", items: [
    { perm: "audit.view", label: "See the audit log" },
    { perm: "staff.manage", label: "Manage staff and roles" },
    { perm: "security.view", label: "See the security page", hint: "Attackers and AI bots, with their IP addresses" },
  ] },
];
export const ALL_PERMS: Perm[] = PERM_GROUPS.flatMap((g) => g.items.map((i) => i.perm));
export const PERM_LABEL = Object.fromEntries(PERM_GROUPS.flatMap((g) => g.items.map((i) => [i.perm, i.label]))) as Record<Perm, string>;

/** Only the Owner role has these: whoever manages staff could make themselves owner, bulk delete can empty the shop, and the security page lists visitors' IP addresses. */
export const OWNER_ONLY: readonly Perm[] = ["staff.manage", "inventory.bulkdelete", "security.view"];
/** Acting on orders or stock needs seeing them, so ticking one of these brings the "See" permission along. */
const NEEDS: Partial<Record<Perm, Perm>> = {
  "orders.update": "orders.view", "orders.markpaid": "orders.view", "orders.cancel": "orders.view",
  "inventory.edit": "inventory.view", "inventory.delete": "inventory.view",
};
export const needs = (perm: Perm) => NEEDS[perm];
export const neededBy = (perm: Perm) => (Object.keys(NEEDS) as Perm[]).filter((k) => NEEDS[k] === perm);

/** Known permissions only, nothing owner-only, plus whatever the ticked ones need, in tick-box order. */
export function cleanPerms(perms: readonly unknown[]): Perm[] {
  const set = new Set(perms.filter((p): p is Perm => ALL_PERMS.includes(p as Perm) && !OWNER_ONLY.includes(p as Perm)));
  for (const p of [...set]) { const n = NEEDS[p]; if (n) set.add(n); }
  return ALL_PERMS.filter((p) => set.has(p));
}

export const OWNER = "owner";
/** The other built-in roles as they come out of the box. The owner can rename them and change what they can do. */
export const DEFAULT_ROLES = {
  operations: { name: "Operations", perms: ["orders.view", "orders.update", "orders.cancel", "inventory.view", "customers.view", "chats.view", "messages.reply"] },
  inventory: { name: "Inventory", perms: ["inventory.view", "inventory.edit", "inventory.delete", "categories.manage"] },
  support: { name: "Support", perms: ["orders.view", "customers.view", "chats.view", "messages.reply"] },
  finance: { name: "Finance", perms: ["orders.view", "orders.markpaid", "audit.view"] },
} satisfies Record<string, { name: string; perms: Perm[] }>;
export const isBuiltIn = (id: string) => id === OWNER || Object.hasOwn(DEFAULT_ROLES, id);

/** A role as the app uses it. `changed`: a built-in role the owner has edited (it can be put back to its defaults). */
export interface RoleDef { id: string; name: string; perms: Perm[]; builtIn: boolean; changed: boolean }

/** Whether a signed-in staff member (or anything else carrying its role's permissions) may do `perm`. */
export const can = (who: { perms: readonly Perm[] } | null | undefined, perm: Perm) => !!who?.perms.includes(perm);

export const STOCK_REASONS = ["restock", "damaged", "returned", "recount", "transfer"] as const;
export type StockReason = (typeof STOCK_REASONS)[number];
