import type { OrderInput } from "./types";

export type PayMethod = OrderInput["payment"]["method"];

/**
 * The ways customers can pay at checkout, in the order they're shown. Pay on delivery only for now (1 November 2026):
 * add "momo" and/or "card" back here to switch online payment on again. The order API refuses any method not listed.
 */
export const PAYMENT_METHODS: readonly PayMethod[] = ["pod"];

export const paymentEnabled = (m: unknown): m is PayMethod => (PAYMENT_METHODS as readonly unknown[]).includes(m);
