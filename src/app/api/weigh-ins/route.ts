import { loadTracker } from "@/lib/db";
import { isSignedIn, signedOut } from "@/lib/session";

export async function GET() {
  if (!(await isSignedIn())) return signedOut();
  return Response.json(await loadTracker());
}
