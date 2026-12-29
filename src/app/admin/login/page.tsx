import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin-auth";

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string; loggedOut?: string }> }) {
  if (await getCurrentAdmin()) redirect("/gestion_foryou");
  const params = await searchParams;
  return <main className="flex min-h-screen items-center justify-center bg-stone-100 px-4"><section className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-7 shadow-sm"><Link href="/" className="text-sm text-stone-500">ForYou</Link><h1 className="mt-5 text-2xl font-semibold">Connexion administrateur</h1><p className="mt-1 text-sm text-stone-500">Accès réservé aux comptes administrateurs autorisés.</p>{params.error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{params.error}</p>}{params.loggedOut && <p role="status" className="mt-5 rounded-lg bg-green-50 p-3 text-sm text-green-800">Vous êtes déconnecté.</p>}<form action="/api/admin/auth/login" method="post" className="mt-6 space-y-4"><label className="block text-sm font-medium">Adresse e-mail<input required type="email" name="email" autoComplete="username" className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" /></label><label className="block text-sm font-medium">Mot de passe<input required type="password" name="password" autoComplete="current-password" className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" /></label><button className="min-h-11 w-full rounded-lg bg-stone-900 px-4 font-medium text-white hover:bg-stone-700">Se connecter</button></form></section></main>;
}
