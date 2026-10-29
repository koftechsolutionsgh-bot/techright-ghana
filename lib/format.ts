export const formatGHS = (n: number) => `GH₵ ${n.toLocaleString("en-GH")}`;
export const discountPct = (price: number, old: number) => Math.round((1 - price / old) * 100);
