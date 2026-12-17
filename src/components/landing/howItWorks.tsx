"use client";

import { motion, type Variants } from "motion/react";
import { LayoutGrid, PenLine, Sparkles, Printer } from "lucide-react";

const steps = [
  {
    icon: LayoutGrid,
    title: "Choisis ton modèle",
    text: "Noël, anniversaire, fête des mères… il y en a pour chaque moment.",
  },
  {
    icon: PenLine,
    title: "Entre le nom de la personne",
    text: "Son prénom s'affiche directement sur la carte.",
  },
  {
    icon: Sparkles,
    title: "L'IA écrit ton message",
    text: "Tu peux le modifier et déplacer le texte où tu veux.",
  },
  {
    icon: Printer,
    title: "Télécharge et imprime",
    text: "En image ou en PDF, prête à offrir.",
  },
];

// Le conteneur lance les étapes une par une (0.3s entre chaque)
const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.3 } },
};

// Chaque étape part vers le bas (y: 60), invisible, puis monte
const item: Variants = {
  hidden: { opacity: 0, y: 60 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } },
};

export default function HowItWorks() {
  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-24">
      {/* Titre */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 0.6 }}
      >
        <h2 className="text-5xl font-extrabold tracking-tight text-slate-800 lg:text-6xl">
          Comment ça{" "}
          <span className="rounded-full bg-red-100 px-3">marche</span>
        </h2>
        <p className="mt-4 text-lg text-slate-500">
          Quatre petites étapes, et ta carte est prête à offrir.
        </p>
      </motion.div>

      {/* Les 4 étapes */}
      <div className="relative mt-16">
        {/* Ligne pointillée derrière (visible seulement sur grand écran) */}
        <svg
          viewBox="0 0 1200 300"
          className="absolute inset-x-0 top-10 hidden h-64 w-full lg:block"
          fill="none"
        >
          <path
            d="M0 200 C200 200 250 80 450 80 S700 200 900 120 S1100 60 1200 120"
            className="stroke-red-200"
            strokeWidth="3"
            strokeDasharray="2 10"
            strokeLinecap="round"
          />
        </svg>

        <motion.ul
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.3 }}
          className="relative grid gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6"
        >
          {steps.map((step, index) => (
            <motion.li
              key={step.title}
              variants={item}
              className={`flex flex-col items-center text-center ${
                index % 2 === 0 ? "lg:mt-32" : ""
              }`}
            >
              {/* Forme rose + icône + numéro */}
              <div className="relative flex size-24 items-center justify-center rounded-[60%_40%_55%_45%/50%_55%_45%_50%] bg-red-100">
                <step.icon className="size-8 text-slate-800" />
                <span className="absolute -right-1 -top-1 flex size-7 items-center justify-center rounded-full bg-slate-800 text-sm font-bold text-white">
                  {index + 1}
                </span>
              </div>

              <h3 className="mt-5 text-xl font-bold text-slate-800">{step.title}</h3>
              <p className="mt-2 max-w-60 text-slate-500">{step.text}</p>
            </motion.li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}