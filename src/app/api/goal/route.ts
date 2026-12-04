import { saveGoal } from "@/lib/db";
import { isSignedIn, signedOut } from "@/lib/session";
import { isValidPounds, toTenth } from "@/lib/weight";

export async function PUT(request: Request) {
  if (!(await isSignedIn())) return signedOut();
  const pounds = (await request.json().catch(() => null))?.pounds;
  if (pounds !== null && !isValidPounds(pounds)) return Response.json({ error: "Invalid goal" }, { status: 400 });
  await saveGoal(pounds === null ? null : toTenth(pounds));
  return Response.json({ ok: true });
}
