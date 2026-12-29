"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE } from "@/lib/admin-auth";
import { revokeAdminToken } from "@/services/admin/admin-auth.service";
export async function logoutAdminAction() {
  const store = await cookies();
  await revokeAdminToken(store.get(ADMIN_COOKIE)?.value);
  store.delete(ADMIN_COOKIE);
  redirect("/gestion_foryou/login?loggedOut=1");
}
