import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-20">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">ForYou</p>
      <h1 className="mt-4 max-w-3xl text-5xl font-bold tracking-tight">Créez des cartes qui font plaisir.</h1>
      <p className="mt-6 max-w-2xl text-lg text-muted-foreground">Choisissez un modèle et personnalisez votre message pour chaque occasion.</p>
      <Link className="mt-8 w-fit rounded-md bg-primary px-5 py-3 font-medium text-primary-foreground" href="/modeles">Découvrir les modèles</Link>
    </main>
  );
}
