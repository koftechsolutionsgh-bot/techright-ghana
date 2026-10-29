import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CheckoutClient from "./CheckoutClient";

// Checkout is for signed-in customers only. The cart lives in the browser, so it is still there after signing in.
export default async function CheckoutPage() {
  if (!(await getCurrentUser())) redirect("/signin?next=/checkout&reason=checkout");
  return <CheckoutClient />;
}
