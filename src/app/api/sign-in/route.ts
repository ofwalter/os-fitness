import { recordFailedSignIn, tooManyFailedSignIns } from "@/lib/db";
import { isPassphrase, startSession } from "@/lib/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (await tooManyFailedSignIns()) {
    return Response.json({ error: "Too many wrong tries. Wait 15 minutes, then try again." }, { status: 429 });
  }
  if (typeof body?.passphrase !== "string" || !isPassphrase(body.passphrase)) {
    await recordFailedSignIn();
    return Response.json({ error: "That passphrase isn't right." }, { status: 401 });
  }
  await startSession();
  return Response.json({ ok: true });
}
