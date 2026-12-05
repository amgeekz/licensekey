import { db } from "../../lib/firebaseAdmin.js";
import { applyCommon, isValidLicenseKey, isValidProduct } from "../../lib/security.js";

export default async function handler(req, res) {
  if (applyCommon(req, res, "POST, OPTIONS")) return;

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const { licenseKey, product = "digiflazz" } = req.body || {};

    if (!isValidLicenseKey(licenseKey)) {
      return res.status(400).json({ ok: false, message: "licenseKey kosong / tidak valid" });
    }

    if (!isValidProduct(product)) {
      return res.status(400).json({ ok: false, message: "Product tidak valid" });
    }

    const docRef = db.collection("licenses").doc(licenseKey);
    const snap = await docRef.get();

    if (!snap.exists) {
      return res.status(404).json({ ok: false, message: "License tidak ditemukan" });
    }

    await docRef.update({
      [`products.${product}.deviceId`]: null,
      [`products.${product}.deviceName`]: null,
      [`products.${product}.status`]: "unused"
    });

    return res.json({
      ok: true,
      message: `Device ${product} berhasil dilepas. License siap dipakai di perangkat lain.`
    });
  } catch (err) {
    console.error("License release error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
