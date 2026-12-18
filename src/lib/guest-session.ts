
import "server-only";

import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./prisma";

const COOKIE_NAME = "foryou_guest";
const SESSION_DURATION_DAYS = 180;
const LAST_SEEN_INTERVAL_MS = 15 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function getOrCreateGuestSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (token) {
    const tokenHash = hashToken(token);

    const existingSession = await prisma.guestSession.findUnique({
      where: { tokenHash },
    });

    if (
      existingSession &&
      !existingSession.revokedAt &&
      existingSession.expiresAt > new Date()
    ) {
      const elapsed =
        Date.now() - existingSession.lastSeenAt.getTime();

      if (elapsed > LAST_SEEN_INTERVAL_MS) {
        await prisma.guestSession.update({
          where: { id: existingSession.id },
          data: { lastSeenAt: new Date() },
        });
      }

      return existingSession;
    }
  }

  const newToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date();

  expiresAt.setDate(
    expiresAt.getDate() + SESSION_DURATION_DAYS
  );

  const session = await prisma.guestSession.create({
    data: {
      tokenHash: hashToken(newToken),
      expiresAt,
      lastSeenAt: new Date(),
    },
  });

  cookieStore.set(COOKIE_NAME, newToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return session;
}

/**
 * Lecture seule de la session courante (ne crée jamais de session ni de cookie).
 * Utilisable dans les Server Components et les Route Handlers de lecture.
 */
export async function getCurrentGuestSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await prisma.guestSession.findUnique({
    where: { tokenHash: hashToken(token) },
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  return session;
}
