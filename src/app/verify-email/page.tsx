"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AuthCard, { AuthNotice } from "@/components/store/AuthCard";
import { verifyEmail } from "@/lib/storeAuth";

type Status = "checking" | "done" | "error";

export default function VerifyEmailPage() {
  const [status, setStatus] = useState<Status>("checking");
  const [message, setMessage] = useState("");
  const started = useRef(false);

  useEffect(() => {
    // In sviluppo React esegue l'effetto due volte: il link va usato una volta sola
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.hash.slice(1));
    const link = {
      id: params.get("id") ?? "",
      hash: params.get("hash") ?? "",
      expires: params.get("expires") ?? "",
      signature: params.get("signature") ?? "",
    };

    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }

    if (!link.id || !link.hash || !link.expires || !link.signature) {
      setMessage("This confirmation link is not complete.");
      setStatus("error");
      return;
    }

    verifyEmail(link)
      .then((text) => {
        setMessage(text);
        setStatus("done");
      })
      .catch((err) => {
        setMessage(err instanceof Error ? err.message : "This confirmation link is not valid.");
        setStatus("error");
      });
  }, []);

  if (status === "checking") {
    return <AuthCard title="Confirming your email...">Please wait a moment.</AuthCard>;
  }

  if (status === "done") {
    return (
      <AuthCard title="Email confirmed">
        <AuthNotice tone="ok">{message}</AuthNotice>
        <p style={{ marginTop: 16, opacity: 0.8, lineHeight: 1.6 }}>You can now place orders in the shop.</p>
        <p style={{ marginTop: 16 }}>
          <Link href="/shop">Go to the shop</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="We could not confirm your email">
      <AuthNotice tone="error">{message}</AuthNotice>
      <p style={{ marginTop: 16, opacity: 0.8, lineHeight: 1.6 }}>
        Log in to the shop and use &quot;Send the link again&quot; to receive a new confirmation email.
      </p>
      <p style={{ marginTop: 16 }}>
        <Link href="/shop">Go to the shop</Link>
      </p>
    </AuthCard>
  );
}