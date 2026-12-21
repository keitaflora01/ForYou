import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { UserRole } from "@/generated/prisma/enums";
import { getDummyHash, verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

/**
 * Authentification des administrateurs (indépendante des sessions anonymes des clients).
 * - Jeton aléatoire de 256 bits, seule son empreinte SHA-256 est stockée.
 * - Verrouillage temporaire après plusieurs échecs.
 * - Message d'erreur identique quel que soit le motif (pas d'énumération des comptes).
 */

export const ADMIN_SESSION_HOURS = 8;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const LAST_SEEN_INTERVAL_MS = 5 * 60 * 1000;

export const GENERIC_LOGIN_ERROR = "Identifiants invalides ou accès non autorisé.";

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export type LoginResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; error: string };

export async function loginAdmin(emailInput: string, password: string, userAgent?: string | null): Promise<LoginResult> {
  const email = emailInput.trim().toLowerCase();
  if (!email || !password || email.length > 254 || password.length > 256) return { ok: false, error: GENERIC_LOGIN_ERROR };

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    await verifyPassword(password, await getDummyHash());
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { ok: false, error: "Trop de tentatives. Réessayez dans quelques minutes." };
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    const failed = user.failedLoginCount + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: failed >= MAX_FAILED_ATTEMPTS
        ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
        : { failedLoginCount: failed },
    });
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }
  // Mot de passe correct mais rôle insuffisant ou compte désactivé : même message.
  if (user.role !== UserRole.ADMIN || !user.isActive) return { ok: false, error: GENERIC_LOGIN_ERROR };

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_HOURS * 3_600_000);
  await prisma.$transaction([
    prisma.userSession.create({
      data: { tokenHash: hashSessionToken(token), expiresAt, userId: user.id, userAgent: userAgent?.slice(0, 300) ?? null },
    }),
    prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } }),
  ]);
  return { ok: true, token, expiresAt };
}

export type AdminIdentity = { id: string; email: string; name: string | null; sessionId: string };

/** Résout un jeton en administrateur actif, ou null. */
export async function getAdminFromToken(token: string | undefined | null): Promise<AdminIdentity | null> {
  if (!token || token.length > 100) return null;
  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true, isActive: true } } },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  if (session.user.role !== UserRole.ADMIN || !session.user.isActive) return null;

  if (Date.now() - session.lastSeenAt.getTime() > LAST_SEEN_INTERVAL_MS) {
    await prisma.userSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  return { id: session.user.id, email: session.user.email, name: session.user.name, sessionId: session.id };
}

export async function revokeAdminToken(token: string | undefined | null) {
  if (!token) return;
  await prisma.userSession.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
