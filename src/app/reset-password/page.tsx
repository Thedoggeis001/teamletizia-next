"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AuthCard, { AuthNotice, authButtonStyle, authInputStyle, authLabelStyle } from "@/components/store/AuthCard";
import { resetPassword } from "@/lib/storeAuth";

type Status = "checking" | "ready" | "missing" | "loading" | "done" | "error";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<Status>("checking");
  const [message, setMessage] = useState("");

  // Token ed email arrivano dopo il "#": li leggiamo e li togliamo subito dalla barra degli indirizzi
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const linkToken = params.get("token") ?? "";
    const linkEmail = params.get("email") ?? "";

    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }

    if (!linkToken || !linkEmail) {
      setStatus("missing");
      return;
    }

    setToken(linkToken);
    setEmail(linkEmail);
    setStatus("ready");
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "loading") return;

    if (password !== confirmation) {
      setMessage("The two passwords do not match.");
      setStatus("error");
      return;
    }

    setStatus("loading");
    setMessage("");

    try {
      setMessage(await resetPassword(token, email, password, confirmation));
      setPassword("");
      setConfirmation("");
      setStatus("done");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not reset your password. Please try again.");
      setStatus("error");
    }
  }

  if (status === "checking") {
    return <AuthCard title="Choose a new password">Loading...</AuthCard>;
  }

  if (status === "missing") {
    return (
      <AuthCard title="Choose a new password">
        <AuthNotice tone="error">This link is not complete. Please request a new one.</AuthNotice>
        <p style={{ marginTop: 16 }}>
          <Link href="/forgot-password">Request a new link</Link>
        </p>
      </AuthCard>
    );
  }

  if (status === "done") {
    return (
      <AuthCard title="Password changed">
        <AuthNotice tone="ok">{message}</AuthNotice>
        <p style={{ marginTop: 16, opacity: 0.8, lineHeight: 1.6 }}>
          For your security you have been logged out of all your devices.
        </p>
        <p style={{ marginTop: 16 }}>
          <Link href="/shop">Go to the shop and log in</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password" subtitle={`For the account ${email}`}>
      <form onSubmit={onSubmit} style={{ display: "grid", gap: 14 }}>
        <div>
          <label htmlFor="password" style={authLabelStyle}>
            New password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={authInputStyle}
            required
          />
        </div>

        <div>
          <label htmlFor="confirmation" style={authLabelStyle}>
            Repeat the new password
          </label>
          <input
            id="confirmation"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            style={authInputStyle}
            required
          />
        </div>

        <button type="submit" disabled={status === "loading"} style={authButtonStyle}>
          {status === "loading" ? "Saving..." : "Save the new password"}
        </button>

        {status === "error" ? (
          <>
            <AuthNotice tone="error">{message}</AuthNotice>
            <p style={{ margin: 0, fontSize: 14 }}>
              <Link href="/forgot-password">Request a new link</Link>
            </p>
          </>
        ) : null}
      </form>
    </AuthCard>
  );
}