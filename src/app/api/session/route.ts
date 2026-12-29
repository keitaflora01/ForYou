
import { connection, NextResponse } from "next/server";
import { getOrCreateGuestSession } from "@/lib/guest-session";

export async function GET() {
  await connection();
  try {
    const session = await getOrCreateGuestSession();

    return NextResponse.json({
      success: true,
      message: "Session anonyme active",
      sessionId: session.id,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    console.error("Guest session error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Impossible de créer la session",
      },
      { status: 500 }
    );
  }
}
