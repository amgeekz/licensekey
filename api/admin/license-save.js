import { db } from "../../lib/firebaseAdmin.js";
import verifyToken from "./_verifyToken.js";
import {
  applyCommon,
  isValidLicenseKey,
  isValidStatus,
  normalizeDate
} from "../../lib/security.js";
import { isPlan } from "../../lib/plans.js";

export default async function handler(req, res) {
  if (applyCommon(req, res, "POST, OPTIONS")) return;

  await verifyToken(req, res, async () => {
    if (req.method !== "POST") {
      return res.status(405).json({ ok: false, message: "Method not allowed" });
    }

    try {
      const body = req.body || {};
      const { licenseKey, ownerEmail, status } = body;

      if (!isValidLicenseKey(licenseKey)) {
        return res.status(400).json({ ok: false, message: "licenseKey tidak valid" });
      }

      if (status && !isValidStatus(status)) {
        return res.status(400).json({ ok: false, message: "Status tidak valid" });
      }

      const payload = {
        licenseKey,
        ownerEmail: typeof ownerEmail === "string" ? ownerEmail.slice(0, 200) : "",
        status: status || "active",
        updatedAt: new Date()
      };

      if (status === "unused") {
        payload.products = null;
      }

      if (Object.prototype.hasOwnProperty.call(body, "plan")) {
        const plan = body.plan || null;
        if (plan && !isPlan(plan)) {
          return res.status(400).json({ ok: false, message: "Plan tidak valid" });
        }
        payload.plan = plan;
      }

      if (Object.prototype.hasOwnProperty.call(body, "expiresAt")) {
        if (body.expiresAt) {
          const expiresAt = normalizeDate(body.expiresAt);
          if (!expiresAt) {
            return res.status(400).json({ ok: false, message: "expiresAt tidak valid" });
          }
          payload.expiresAt = expiresAt;
        } else {
          payload.expiresAt = null;
        }
      }

      const docRef = db.collection("licenses").doc(licenseKey);
      await docRef.set(payload, { merge: true });

      return res.json({ ok: true, message: "License disimpan/diupdate" });
    } catch (err) {
      console.error("license-save error:", err);
      return res.status(500).json({ ok: false, message: "Server error" });
    }
  });
}
