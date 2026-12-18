import type { Metadata } from "next";
import { AICreateForm } from "@/components/ai/ai-create-form";

export const metadata: Metadata = {
  title: "Créer une carte avec l’IA | ForYou",
  description: "Décrivez votre intention : l’IA rédige le message et compose un décor original pour votre carte.",
};

export default function CreateWithAIPage() {
  return (
    <main className="min-h-screen bg-stone-50 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-green-700">Création IA</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-stone-900">Racontez-nous votre carte</h1>
        <p className="mt-2 mb-7 text-stone-600">L’IA comprend votre intention, vous propose trois messages différents et crée un décor original. Tout reste modifiable ensuite.</p>
        <AICreateForm />
      </div>
    </main>
  );
}
