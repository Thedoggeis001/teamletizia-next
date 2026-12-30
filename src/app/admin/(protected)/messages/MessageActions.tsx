"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteMessage, setMessageRead } from "./actions";
import { ADMIN_MESSAGES_CHANGED_EVENT } from "@/components/admin/AdminNav";

type ActionResult = { ok: true } | { ok: false; error: string };

export default function MessageActions({
  id,
  isRead,
  replyHref,
}: {
  id: string;
  isRead: boolean;
  replyHref: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function run(task: () => Promise<ActionResult>) {
    setError("");
    startTransition(async () => {
      try {
        const result = await task();
        if (!result.ok) {
          setError(result.error);
          return;
        }
        window.dispatchEvent(new Event(ADMIN_MESSAGES_CHANGED_EVENT));
        router.refresh();
      } catch {
        setError("Errore di rete, riprova.");
      }
    });
  }

  function onReply() {
    // Il link mailto si apre comunque; intanto segniamo il messaggio come letto
    if (!isRead) run(() => setMessageRead(id, true));
  }

  function onDelete() {
    if (!window.confirm("Eliminare definitivamente questo messaggio?")) return;
    run(() => deleteMessage(id));
  }

  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <a href={replyHref} onClick={onReply} style={primaryButton}>
        Rispondi via email
      </a>

      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => setMessageRead(id, !isRead))}
        style={secondaryButton}
      >
        {isRead ? "Segna come da leggere" : "Segna come letto"}
      </button>

      <button
        type="button"
        disabled={pending}
        onClick={onDelete}
        style={{ ...secondaryButton, borderColor: "rgba(255,80,80,0.6)", color: "#ff8080" }}
      >
        Elimina
      </button>

      {pending ? <span style={{ fontSize: 13, opacity: 0.7 }}>Salvataggio…</span> : null}
      {error ? <span style={{ fontSize: 13, color: "#ff8080" }}>{error}</span> : null}
    </div>
  );
}

const primaryButton: React.CSSProperties = {
  display: "inline-block",
  padding: "8px 12px",
  border: "1px solid #ff0a78",
  borderRadius: 10,
  textDecoration: "none",
  fontSize: 14,
};

const secondaryButton: React.CSSProperties = {
  padding: "8px 12px",
  border: "1px solid rgba(255,255,255,0.2)",
  borderRadius: 10,
  background: "transparent",
  color: "inherit",
  fontSize: 14,
  cursor: "pointer",
};