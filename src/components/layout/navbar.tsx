"use client"
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "../ui/button";

const links = [
  { label: "Noël", href: "/modeles/noel" },
  { label: "Nouvel An", href: "/modeles/nouvel-an" },
  { label: "Saint-Valentin", href: "/modeles/saint-valentin" },
  { label: "Anniversaire", href: "/modeles/anniversaire" },
  { label: "Fête des mères", href: "/modeles/fete-des-meres" },
  { label: "Fête des pères", href: "/modeles/fete-des-peres" },
];

export default function Navbar() {
    const pathname = usePathname();
    return (
        <header className="w-full bg-white">
            <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
                <div className="flex items-center gap-10">
                    <Link href="/" className="relative text-3xl font-extrabold tracking-tight text-slate-800">
                        <span className="absolute -top-3 -left-2 -rotate-[20deg]">
                            <span className="relative block">
                                <span className="block h-4 w-6 rounded-t-full bg-red-600" />
                                <span className="block h-1.5 w-7 -translate-x-0.5 rounded-full bg-white shadow" />
                                <span className="absolute -top-1 right-0 size-2.5 rounded-full bg-white shadow" />
                            </span>
                        </span>
                        foryou <span className="text-red-600">.</span>
                    </Link>

                    <ul className="hidden items-center gap-7 lg:flex ml-30">
                        {links.map((link) => (
                            <li key={link.href}>
                                <Link
                                    href={link.href}
                                    className={`font-semibold transition-colors hover:text-red-600 ${pathname === link.href ? "text-red-600" : "text-slate-800"
                                        }`}
                                >
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* actions */}
                <div className="flex items-center gap-3">
                    <Button variant="secondary" size="icon" className="size-11 rounded-full">
                        <Search className="size-5" />
                    </Button>
                  
                    <Button asChild className="h-11 rounded-full bg-red-600 px-6 font-semibold text-white hover:bg-red-700">
                        <Link href="/creer">Créer une carte</Link>
                    </Button>
                </div>
            </nav>
        </header>
    )
}