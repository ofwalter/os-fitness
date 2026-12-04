import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "session";

// The cookie is derived from the passphrase, so changing the passphrase signs every device out.
function token(passphrase: string) {
  return createHmac("sha256", passphrase).update("os-fitness session").digest("hex");
}

function expectedToken() {
  if (!process.env.APP_PASSPHRASE) throw new Error("APP_PASSPHRASE is not set");
  return token(process.env.APP_PASSPHRASE);
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const isPassphrase = (guess: string) => same(token(guess), expectedToken());

export async function isSignedIn() {
  return same((await cookies()).get(COOKIE)?.value ?? "", expectedToken());
}

export async function startSession() {
  (await cookies()).set(COOKIE, expectedToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 400 * 24 * 60 * 60, // the longest browsers allow
  });
}

export const signedOut = () => Response.json({ error: "Signed out" }, { status: 401 });
