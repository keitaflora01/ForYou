"use client";

import { AlertDialog } from "radix-ui";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { buttonClass } from "./ui";

type Result = { ok: boolean; message: string } | undefined | void;

/**
 * Bouton d'action protégé par une confirmation explicite.
 * L'action serveur fait elle-même la vérification ADMIN : ce composant ne gère que l'interface.
 */
export function ConfirmAction({
  label, title, description, confirmLabel = "Confirmer", variant = "secondary", action, children,
}: {
  label: string;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  variant?: "secondary" | "danger" | "primary";
  action: () => Promise<Result>;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const run = () => start(async () => {
    const result = await action();
    if (result) setFeedback(result);
    if (!result || result.ok) {
      setOpen(false);
      router.refresh();
    }
  });

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <AlertDialog.Root open={open} onOpenChange={(v) => { setOpen(v); if (v) setFeedback(null); }}>
        <AlertDialog.Trigger asChild>
          <button type="button" className={buttonClass[variant]}>{label}</button>
        </AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,460px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl">
            <AlertDialog.Title className="text-lg font-semibold text-stone-900">{title}</AlertDialog.Title>
            <AlertDialog.Description asChild>
              <div className="mt-2 text-sm text-stone-600">{description}</div>
            </AlertDialog.Description>
            {children}
            {feedback && !feedback.ok && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{feedback.message}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <AlertDialog.Cancel asChild><button type="button" className={buttonClass.secondary} disabled={pending}>Annuler</button></AlertDialog.Cancel>
              <button type="button" onClick={run} disabled={pending} className={buttonClass[variant === "secondary" ? "primary" : variant]}>
                {pending ? "En cours…" : confirmLabel}
              </button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
      {feedback?.ok && <span role="status" className="text-xs text-green-700">{feedback.message}</span>}
    </span>
  );
}
