import { staffRoute } from "@/lib/admin/appSession";
import { pushConfigured } from "@/lib/push";

/** Who is signed in and what their role allows, so the app shows only the parts they can use. */
export const GET = staffRoute(null, async ({ staff }) => ({ id: staff.id, name: staff.name, email: staff.email, role: staff.roleName, perms: staff.perms, push: pushConfigured() }));
