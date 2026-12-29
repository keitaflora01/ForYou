import { Suspense, type ReactNode } from "react";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminShell } from "@/components/admin/shell";
import { logoutAdminAction } from "@/app/actions/admin/auth";

<<<<<<< HEAD
export const instant = false;

export default async function AdminLayout({ children }: { children: ReactNode }) {
=======
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-gray-500">Chargement…</p>}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
>>>>>>> refs/remotes/origin/main
  const pathname = (await headers()).get("x-pathname") ?? "";
  if (pathname === "/gestion_foryou/login") return <>{children}</>;
  const admin = await requireAdmin();

  return (
    <AdminShell
      topbar={
        <div className="flex w-full items-center justify-between gap-3">
          <p className="text-sm font-medium text-stone-700">Espace d’administration</p>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-stone-600 sm:inline">{admin.name || admin.email}</span>
            <form action={logoutAdminAction}>
              <button className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium hover:bg-stone-50">Déconnexion</button>
            </form>
          </div>
        </div>
      }
    >
      {children}
    </AdminShell>
  );
}