import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CheckoutClient from "./CheckoutClient";
import { T } from "@/components/I18n";
import { checkoutMethods, paystackTestMode } from "@/lib/paystack";

// Checkout is for signed-in customers only. The cart lives in the browser, so it is still there after signing in.
export default async function CheckoutPage() {
  if (!(await getCurrentUser())) redirect("/signin?next=/checkout&reason=checkout");
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold text-ink"><T k="checkout" /></h1>
      <CheckoutClient methods={checkoutMethods()} testMode={paystackTestMode()} />
    </div>
  );
}
