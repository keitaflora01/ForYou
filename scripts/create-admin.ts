/**
 * Création (ou promotion) contrôlée d'un compte ADMIN. Aucun identifiant n'est stocké dans le dépôt.
 *
 *   pnpm admin:create                         → demande email, nom et mot de passe (saisie masquée)
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… pnpm admin:create   → mode non interactif
 *   pnpm admin:create --reset-password        → remplace le mot de passe d'un compte existant
 */
import { createInterface } from "node:readline";
import { UserRole } from "@/generated/prisma/enums";
import { hashPassword, PASSWORD_MIN_LENGTH } from "@/lib/password";
import { prisma } from "@/lib/prisma";

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      const write = (rl as unknown as { _writeToOutput: (s: string) => void });
      write._writeToOutput = (s: string) => { if (s.includes(question)) process.stdout.write(s); };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

async function main() {
  const reset = process.argv.includes("--reset-password");
  const email = (process.env.ADMIN_EMAIL || (await ask("Email administrateur : "))).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email invalide.");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.role === UserRole.ADMIN && !reset) {
    console.log(`Le compte ADMIN ${email} existe déjà. Utilisez --reset-password pour changer son mot de passe.`);
    return;
  }

  const name = process.env.ADMIN_NAME ?? (existing ? existing.name ?? "" : await ask("Nom affiché (facultatif) : "));
  let password = process.env.ADMIN_PASSWORD ?? "";
  if (!password) {
    password = await ask(`Mot de passe (${PASSWORD_MIN_LENGTH} caractères minimum) : `, true);
    const confirm = await ask("Confirmez le mot de passe : ", true);
    if (password !== confirm) throw new Error("Les mots de passe ne correspondent pas.");
  }
  const passwordHash = await hashPassword(password);

  if (existing) {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: existing.id },
        data: { role: UserRole.ADMIN, isActive: true, passwordHash, failedLoginCount: 0, lockedUntil: null },
      }),
      // Un changement de mot de passe invalide toutes les sessions existantes.
      prisma.userSession.updateMany({ where: { userId: existing.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    console.log(`Compte ${email} mis à jour (rôle ADMIN, nouveau mot de passe).`);
  } else {
    await prisma.user.create({ data: { email, name: name || null, passwordHash, role: UserRole.ADMIN } });
    console.log(`Compte ADMIN créé : ${email}`);
  }
}

main()
  .catch((error) => {
    console.error("Échec :", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
