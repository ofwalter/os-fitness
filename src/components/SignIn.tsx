"use client";
import { useState, type FormEvent } from "react";

export function SignIn() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const passphrase = new FormData(event.currentTarget).get("passphrase");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/sign-in", { method: "POST", body: JSON.stringify({ passphrase }) });
      if (response.ok) return location.reload();
      setError((await response.json()).error);
    } catch {
      setError("Couldn't connect. Try again.");
    }
    setBusy(false);
  }

  return (
    <form className="sign-in" method="post" onSubmit={submit}>
      <label htmlFor="passphrase">Passphrase</label>
      <input id="passphrase" name="passphrase" type="password" autoComplete="current-password" required autoFocus />
      <button className="primary" disabled={busy}>{busy ? "Opening…" : "Open"}</button>
      <p role="alert">{error}</p>
    </form>
  );
}
