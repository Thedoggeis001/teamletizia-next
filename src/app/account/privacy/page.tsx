"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AuthCard, { AuthNotice, authInputStyle, authLabelStyle } from "@/components/store/AuthCard";
import { getStoreMe, isStoreLoggedIn, type StoreUser } from "@/lib/storeAuth";
import { deleteMyAccount, downloadMyData } from "@/lib/storeAccount";

export default function AccountPrivacyPage() {
  const [user, setUser] = useState<StoreUser | null>(null);
  const [checking, setChecking] = useState(true);

  const [downloading, setDownloading] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const [password, setPassword] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deletedMessage, setDeletedMessage] = useState("");

  useEffect(() => {
    if (!isStoreLoggedIn()) {
      setChecking(false);
      return;
    }

    getStoreMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  async function onDownload() {
    setDownloading(true);
    setDownloadMessage(null);

    try {
      await downloadMyData();
      setDownloadMessage({ tone: "ok", text: "Your data file has been downloaded." });
    } catch (err) {
      setDownloadMessage({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not download your data.",
      });
    } finally {
      setDownloading(false);
    }
  }

  async function onDelete(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (deleting || !understood) return;

    if (!window.confirm("Delete your account for good? This cannot be undone.")) return;

    setDeleting(true);
    setDeleteError("");

    try {
      setDeletedMessage(await deleteMyAccount(password));
      setPassword("");
      setUser(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete your account.");
    } finally {
      setDeleting(false);
    }
  }

  if (checking) {
    return <AuthCard title="Privacy & your data">Loading...</AuthCard>;
  }

  if (deletedMessage) {
    return (
      <AuthCard title="Account deleted">
        <AuthNotice tone="ok">{deletedMessage}</AuthNotice>
        <p style={{ marginTop: 16, opacity: 0.8, lineHeight: 1.6 }}>
          We sent a confirmation to your email. You have been logged out of all your devices.
        </p>
        <p style={{ marginTop: 16 }}>
          <Link href="/">Go to the home page</Link>
        </p>
      </AuthCard>
    );
  }

  if (!user) {
    return (
      <AuthCard title="Privacy & your data">
        <p style={{ lineHeight: 1.6 }}>Please log in to the shop to manage your data.</p>
        <p style={{ marginTop: 16 }}>
          <Link href="/shop">Go to the shop</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Privacy & your data" subtitle={`Account: ${user.email}`}>
      {/* ===== Download ===== */}
      <section>
        <h2 style={sectionTitle}>Download my data</h2>
        <p style={textStyle}>
          Get a file (JSON) with everything we keep about your account: your profile, your orders, shipping
          addresses and digital keys.
        </p>
        <button type="button" onClick={onDownload} disabled={downloading} style={secondaryButton}>
          {downloading ? "Preparing the file..." : "Download my data"}
        </button>
        {downloadMessage ? <AuthNotice tone={downloadMessage.tone}>{downloadMessage.text}</AuthNotice> : null}
      </section>

      <hr style={{ border: "none", borderTop: "1px solid rgba(255,255,255,0.1)", margin: "28px 0" }} />

      {/* ===== Cancellazione ===== */}
      <section>
        <h2 style={{ ...sectionTitle, color: "#ff8080" }}>Delete my account</h2>
        <ul style={{ ...textStyle, paddingLeft: 18 }}>
          <li>Your account, name, email, addresses and phone number are deleted.</li>
          <li>You are logged out of all your devices and your cart is emptied.</li>
          <li>We keep only anonymous order records (products, amounts and country), with no link to you.</li>
          <li>Download your keys first: after the deletion you can no longer see them.</li>
          <li>If an order of yours hasn&apos;t been shipped yet, you can delete the account after it ships.</li>
        </ul>

        <form onSubmit={onDelete} style={{ display: "grid", gap: 14, marginTop: 12 }}>
          <div>
            <label htmlFor="delete-password" style={authLabelStyle}>
              Your password
            </label>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={authInputStyle}
              required
            />
          </div>

          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, lineHeight: 1.5 }}>
            <input
              type="checkbox"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
              style={{ marginTop: 4 }}
            />
            I understand that this cannot be undone.
          </label>

          <button
            type="submit"
            disabled={deleting || !understood || !password}
            style={{
              ...dangerButton,
              opacity: deleting || !understood || !password ? 0.5 : 1,
              cursor: deleting || !understood || !password ? "not-allowed" : "pointer",
            }}
          >
            {deleting ? "Deleting..." : "Delete my account"}
          </button>

          {deleteError ? <AuthNotice tone="error">{deleteError}</AuthNotice> : null}
        </form>
      </section>
    </AuthCard>
  );
}

const sectionTitle: React.CSSProperties = {
  margin: "0 0 8px",
  fontSize: 18,
};

const textStyle: React.CSSProperties = {
  margin: "0 0 14px",
  opacity: 0.8,
  lineHeight: 1.6,
  fontSize: 14,
};

const secondaryButton: React.CSSProperties = {
  padding: "11px 14px",
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.25)",
  background: "transparent",
  color: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

const dangerButton: React.CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 14,
  border: "1px solid rgba(255,80,80,0.7)",
  background: "rgba(255,80,80,0.15)",
  color: "#ff9a9a",
  fontWeight: 700,
  fontSize: 15,
};