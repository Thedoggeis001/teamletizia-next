import Link from "next/link";

/** Riquadro centrato per le pagine password dimenticata / nuova password / conferma email */
export default function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <main style={{ maxWidth: 480, margin: "48px auto 64px", padding: "0 16px" }}>
      <section
        style={{
          border: "1px solid rgba(233,30,99,0.25)",
          borderRadius: 24,
          padding: 28,
          background: "rgba(255,255,255,0.02)",
          boxShadow: "0 18px 44px rgba(0,0,0,0.45)",
        }}
      >
        <p style={{ margin: 0, fontSize: 11, letterSpacing: "0.24em", textTransform: "uppercase", opacity: 0.5 }}>
          Team Letizia Store
        </p>
        <h1 style={{ margin: "12px 0 0", fontSize: 30 }}>{title}</h1>
        {subtitle ? <p style={{ marginTop: 10, opacity: 0.7, lineHeight: 1.6 }}>{subtitle}</p> : null}

        <div style={{ marginTop: 20 }}>{children}</div>
      </section>

      <p style={{ textAlign: "center", marginTop: 18, fontSize: 14, opacity: 0.7 }}>
        <Link href="/shop">← Back to the shop</Link>
      </p>
    </main>
  );
}

export const authInputStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.15)",
  background: "rgba(0,0,0,0.3)",
  color: "inherit",
  fontSize: 15,
};

export const authButtonStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 14,
  border: "none",
  background: "#e91e63",
  color: "#fff",
  fontWeight: 600,
  fontSize: 15,
  cursor: "pointer",
};

export const authLabelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 6,
  fontSize: 12,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  opacity: 0.6,
};

export function AuthNotice({ tone, children }: { tone: "ok" | "error" | "info"; children: React.ReactNode }) {
  const colors = {
    ok: { border: "rgba(125,255,155,0.35)", text: "#7dff9b" },
    error: { border: "rgba(255,80,80,0.45)", text: "#ff8080" },
    info: { border: "rgba(255,255,255,0.2)", text: "inherit" },
  }[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      style={{
        marginTop: 16,
        padding: "12px 14px",
        borderRadius: 14,
        border: `1px solid ${colors.border}`,
        color: colors.text,
        lineHeight: 1.5,
        fontSize: 14,
      }}
    >
      {children}
    </div>
  );
}