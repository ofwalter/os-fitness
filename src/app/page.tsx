import { SignIn } from "@/components/SignIn";
import { Tracker } from "@/components/Tracker";
import { loadTracker } from "@/lib/db";
import { isSignedIn } from "@/lib/session";

export default async function Page() {
  if (!(await isSignedIn())) return <SignIn />;
  return <Tracker initial={await loadTracker()} />;
}
