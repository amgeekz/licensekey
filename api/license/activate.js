import { db, admin } from "../../lib/firebaseAdmin.js";
import { applyCommon, isValidLicenseKey, isValidProduct } from "../../lib/security.js";
import { getPlan } from "../../lib/plans.js";

const PRODUCTS = ["digiflazz", "whatsapp", "telegram"];

export default async function handler(req, res) {
  if (applyCommon(req, res, "POST, OPTIONS")) return;

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const { licenseKey, deviceId, deviceName, product = "digiflazz" } = req.body || {};

    if (!isValidLicenseKey(licenseKey) || !deviceId) {
      return res.status(400).json({ ok: false, message: "licenseKey / deviceId kosong" });
    }

    if (!isValidProduct(product)) {
      return res.status(400).json({ ok: false, message: "Product tidak valid" });
    }

    const docRef = db.collection("licenses").doc(licenseKey);
    const snap = await docRef.get();

    if (!snap.exists) {
      return res.status(404).json({ ok: false, message: "License tidak ditemukan" });
    }

    const lic = snap.data();

    if (lic.status === "disabled") {
      return res.status(403).json({ ok: false, message: "License dinonaktifkan" });
    }

    const expiresAt = lic.expiresAt && typeof lic.expiresAt.toDate === "function"
      ? lic.expiresAt.toDate()
      : null;

    if (expiresAt && expiresAt.getTime() < Date.now()) {
      return res.status(403).json({
        ok: false,
        message: "License sudah expired",
        expired: true
      });
    }

    const productData = lic.products?.[product] || {};
    const now = admin.firestore.FieldValue.serverTimestamp();

    if (!productData.deviceId) {
      const plan = lic.plan ? getPlan(lic.plan) : null;
      if (plan && plan.maxProducts) {
        const activeCount = PRODUCTS.filter(
          p => lic.products?.[p]?.deviceId
        ).length;

        if (activeCount >= plan.maxProducts) {
          return res.status(403).json({
            ok: false,
            message: `Batas plan ${lic.plan} tercapai (maksimal ${plan.maxProducts} produk).`,
            planLimited: true
          });
        }
      }

      await docRef.update({
        [`products.${product}`]: {
          status: "active",
          deviceId,
          deviceName: deviceName || null,
          firstActivated: productData.firstActivated || now,
          lastCheckin: now
        },
        status: "active",
        lastCheckin: now
      });

      return res.json({
        ok: true,
        message: `Aktivasi ${product} berhasil`,
        product: product
      });
    }

    if (productData.deviceId === deviceId) {
      await docRef.update({
        [`products.${product}.lastCheckin`]: now,
        [`products.${product}.status`]: "active",
        lastCheckin: now
      });

      return res.json({
        ok: true,
        message: `Device ${product} sama, diizinkan`,
        product: product
      });
    }

    return res.status(403).json({
      ok: false,
      message: `License sudah digunakan di perangkat ${product} lain.`
    });

  } catch (err) {
    console.error("License activate error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
