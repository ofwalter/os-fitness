import { deleteWeighIn, saveWeighIn } from "@/lib/db";
import { isSignedIn, signedOut } from "@/lib/session";
import { DAY, isValidPounds, toTenth } from "@/lib/weight";

type Context = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const invalid = () => Response.json({ error: "Invalid weigh-in" }, { status: 400 });

export async function PUT(request: Request, { params }: Context) {
  if (!(await isSignedIn())) return signedOut();
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const at = body?.at;
  // A day of leeway covers a device whose clock is wrong.
  if (!UUID.test(id) || !isValidPounds(body?.pounds) || typeof at !== "number" || !(at > 0 && at < Date.now() + DAY)) return invalid();
  await saveWeighIn({ id, at, pounds: toTenth(body.pounds) });
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Context) {
  if (!(await isSignedIn())) return signedOut();
  const { id } = await params;
  if (!UUID.test(id)) return invalid();
  await deleteWeighIn(id);
  return Response.json({ ok: true });
}
