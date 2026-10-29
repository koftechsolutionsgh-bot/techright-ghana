/** Staff roles and what each may do. Every server action checks these; hiding a button is never the only guard. */
export const ROLES = ["owner", "operations", "inventory", "support", "finance"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner", operations: "Operations", inventory: "Inventory", support: "Support", finance: "Finance",
};

export type Perm =
  | "orders.view" | "orders.update" | "orders.markpaid" | "orders.cancel"
  | "inventory.view" | "inventory.edit" | "inventory.delete" | "inventory.bulkdelete" | "categories.manage" | "audit.view" | "staff.manage" | "chats.view" | "messages.reply";

const MAP: Record<Perm, Role[]> = {
  "orders.view": ["owner", "operations", "support", "finance"],
  "orders.update": ["owner", "operations"],
  "orders.markpaid": ["owner", "finance"],
  "orders.cancel": ["owner", "operations"],
  "inventory.view": ["owner", "inventory", "operations"],
  "inventory.edit": ["owner", "inventory"],
  "inventory.delete": ["owner", "inventory"],
  "inventory.bulkdelete": ["owner"],
  "categories.manage": ["owner", "inventory"],
  "audit.view": ["owner", "finance"],
  "staff.manage": ["owner"],
  "chats.view": ["owner", "support", "operations"],
  "messages.reply": ["owner", "support", "operations"],
};

export const can = (role: Role, perm: Perm) => MAP[perm].includes(role);
export const isRole = (v: unknown): v is Role => ROLES.includes(v as Role);

export const STOCK_REASONS = ["restock", "damaged", "returned", "recount", "transfer"] as const;
export type StockReason = (typeof STOCK_REASONS)[number];
