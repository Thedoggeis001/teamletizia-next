import { requireAdminForPage } from "@/lib/admin-auth";
import { laravelAdminGet } from "@/lib/laravel-admin-server";
import { ShippingSettingsData } from "@/lib/admin-shipping";
import ShippingSettingsClient from "./ShippingSettingsClient";

export default async function AdminShippingPage() {
  await requireAdminForPage();

  const data = await laravelAdminGet<ShippingSettingsData>("/shipping");

  return (
    <main style={{ maxWidth: 900, margin: "40px auto", padding: "0 16px" }}>
      <h1 style={{ marginBottom: 8 }}>Spedizioni</h1>
      <p style={{ opacity: 0.75, marginTop: 0, marginBottom: 24 }}>
        Fasce di peso e prezzi per zona, e soglie di spedizione gratuita.
      </p>

      {data ? (
        <ShippingSettingsClient initial={data} />
      ) : (
        <p style={{ color: "#ff6b81" }}>Impossibile caricare le impostazioni di spedizione.</p>
      )}
    </main>
  );
}