import { NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  verifyPasscode,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { passcode?: string; actor?: string };
    const passcode = body.passcode ?? "";
    const actor = body.actor === "Ebyy" ? "Ebyy" : "Wili";

    if (!verifyPasscode(passcode)) {
      return NextResponse.json(
        { error: "Passcode salah, coba cek lagi ya." },
        { status: 401 }
      );
    }

    const token = createSessionToken(actor);
    const response = NextResponse.json({ authenticated: true, actor });
    response.cookies.set(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memproses login.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
