import { db } from "../../lib/firebaseAdmin.js";
import { applyCommon, isValidLicenseKey } from "../../lib/security.js";

function toDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const date = new Date(value);
  return isNaN(date.getTime()) ? null : date;
}

export default async function handler(req, res) {
  if (applyCommon(req, res, "GET, OPTIONS")) return;

  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const { licenseKey } = req.query;

    if (!isValidLicenseKey(licenseKey)) {
      return res.status(400).json({ ok: false, message: "licenseKey kosong / tidak valid" });
    }

    const docRef = db.collection("licenses").doc(licenseKey);
    const snap = await docRef.get();

    if (!snap.exists) {
      return res.status(404).json({ ok: false, message: "License tidak ditemukan" });
    }

    const lic = snap.data();

    let products = lic.products || {};

    if (!lic.products && lic.deviceId) {
      products = {
        digiflazz: {
          status: lic.status || "active",
          deviceId: lic.deviceId,
          deviceName: lic.deviceName,
          firstActivated: lic.firstActivated,
          lastCheckin: lic.lastCheckin
        },
        whatsapp: { status: "unused" },
        telegram: { status: "unused" }
      };

      try {
        await docRef.update({ products: products });
      } catch (updateError) {
        console.error("Legacy migration failed:", updateError.message);
      }
    }

    if (!products.digiflazz) products.digiflazz = { status: "unused" };
    if (!products.whatsapp) products.whatsapp = { status: "unused" };
    if (!products.telegram) products.telegram = { status: "unused" };

    const expiresAt = toDate(lic.expiresAt);
    const expired = expiresAt ? expiresAt.getTime() < Date.now() : false;
    const daysRemaining = expiresAt
      ? Math.ceil((expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
      : null;

    return res.json({
      ok: true,
      license: {
        licenseKey: lic.licenseKey,
        ownerEmail: lic.ownerEmail || null,
        status: lic.status || "unknown",
        plan: lic.plan || null,
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        expired,
        daysRemaining,
        products: products,
        firstActivated: toDate(lic.firstActivated),
        lastCheckin: toDate(lic.lastCheckin)
      }
    });
  } catch (err) {
    console.error("License info error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
