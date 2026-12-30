"use client";

import { useState } from "react";
import AuthCard, { AuthNotice, authButtonStyle, authInputStyle, authLabelStyle } from "@/components/store/AuthCard";
import { requestPasswordReset } from "@/lib/storeAuth";

type Status = "idle" | "loading" | "done" | "error";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "loading") return;

    setStatus("loading");
    setMessage("");

    try {
      setMessage(await requestPasswordReset(email.trim()));
      setStatus("done");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setStatus("error");
    }
  }

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter the email of your account and we will send you a link to choose a new password."
    >
      {status === "done" ? (
        <AuthNotice tone="ok">
          {message} The link is valid for 60 minutes. Remember to check your spam folder too.
        </AuthNotice>
      ) : (
        <form onSubmit={onSubmit} style={{ display: "grid", gap: 14 }}>
          <div>
            <label htmlFor="email" style={authLabelStyle}>
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={authInputStyle}
              required
            />
          </div>

          <button type="submit" disabled={status === "loading"} style={authButtonStyle}>
            {status === "loading" ? "Sending..." : "Send me the link"}
          </button>

          {status === "error" ? <AuthNotice tone="error">{message}</AuthNotice> : null}
        </form>
      )}
    </AuthCard>
  );
}