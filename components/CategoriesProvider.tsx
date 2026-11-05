"use client";
import { createContext, useContext } from "react";
import { SIDEBAR_CATEGORIES } from "@/lib/categories";

/** `dept` is the category's department (lib/departments.ts), worked out on the server. */
export interface MenuCategory { slug: string; label: string; dept?: string }
const Ctx = createContext<MenuCategory[]>(SIDEBAR_CATEGORIES);

/** The category list for the shop menus, read on the server (staff manage it in the admin) and shared with the client menus. */
export function CategoriesProvider({ categories, children }: { categories: MenuCategory[]; children: React.ReactNode }) {
  return <Ctx.Provider value={categories}>{children}</Ctx.Provider>;
}
export const useCategories = () => useContext(Ctx);
