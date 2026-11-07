import type { OrderInput } from "./types";

/** Every payment method an order can have, including the old demo ones (momo, card) that older orders still show. */
export type PayMethod = OrderInput["payment"]["method"];

/**
 * The methods a customer can choose at checkout. Which ones are switched on is decided on the server
 * (checkoutMethods() in lib/paystack.ts): Paystack appears once PAYSTACK_SECRET_KEY is set; pay on delivery is always on.
 */
export type CheckoutMethod = "paystack" | "pod";
