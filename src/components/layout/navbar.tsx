"use client"
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "../ui/button";
import { Suspense } from "react";

const links = [
    { label: "Noël", href: "/modeles/noel" },
    { label: "Nouvel An", href: "/modeles/nouvel-an" },
    { label: "Saint-Valentin", href: "/modeles/amour" },
    { label: "Anniversaire", href: "/modeles/anniversaire" },
    { label: "Fête des mères", href: "/modeles/fete-des-meres" },
    { label: "Fête des pères", href: "/modeles/fete-des-peres" },
];

function NavbarContent() {
    const pathname = usePathname();
    return (
        <header className="w-full bg-white">
            <nav className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
                <div className="flex items-center gap-8">
                    <Link href="/" className="relative whitespace-nowrap text-2xl font-extrabold tracking-tight text-slate-800 sm:text-3xl">
                        <span className="absolute -top-3 -left-2 -rotate-[20deg]">
                            <span className="relative block">
                                <span className="block h-4 w-6 rounded-t-full bg-red-600" />
                                <span className="block h-1.5 w-7 -translate-x-0.5 rounded-full bg-white shadow" />
                                <span className="absolute -top-1 right-0 size-2.5 rounded-full bg-white shadow" />
                            </span>
                        </span>
                        foryou<span className="text-red-600">.</span>
                    </Link>

                    <ul className="hidden items-center gap-5 xl:flex">
                        {links.map((link) => (
                            <li key={link.href}>
                                <Link
                                    href={link.href}
                                    className={`whitespace-nowrap text-sm font-semibold transition-colors hover:text-red-600 ${pathname === link.href ? "text-red-600" : "text-slate-800"}`}
                                >
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* actions */}
                <div className="flex items-center gap-2 sm:gap-3">
                    <Button variant="secondary" size="icon" aria-label="Rechercher" className="hidden size-11 rounded-full sm:inline-flex">
                        <Search className="size-5" />
                    </Button>

                    <Button asChild variant="secondary" className="h-11 rounded-full px-3 font-semibold sm:px-5">
                        <Link href="/dashboard">Mes cartes</Link>
                    </Button>

                    <Button asChild className="h-11 rounded-full bg-red-600 px-4 font-semibold text-white hover:bg-red-700 sm:px-6">
                        <Link href="/creer">
                            <span className="sm:hidden">Créer</span>
                            <span className="hidden sm:inline">Créer une carte</span>
                        </Link>
                    </Button>
                </div>
            </nav>

            {/* liens sur petits et moyens écrans */}
            <ul className="flex gap-5 overflow-x-auto px-4 pb-3 sm:px-6 xl:hidden">
                {links.map((link) => (
                    <li key={link.href} className="shrink-0">
                        <Link
                            href={link.href}
                            className={`text-sm font-semibold hover:text-red-600 ${pathname === link.href ? "text-red-600" : "text-slate-800"}`}
                        >
                            {link.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </header>
    )
}

export default function Navbar() {
    return (
        <Suspense fallback={<div className="h-24 w-full bg-white" />}>
            <NavbarContent />
        </Suspense>
    );
}