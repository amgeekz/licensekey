import { db } from "../../lib/firebaseAdmin.js";
import verifyToken from "./_verifyToken.js";
import { applyCommon } from "../../lib/security.js";

function toDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const date = new Date(value);
  return isNaN(date.getTime()) ? null : date;
}

export default async function handler(req, res) {
  if (applyCommon(req, res, "GET, OPTIONS")) return;

  await verifyToken(req, res, async () => {
    try {
      const licensesRef = db.collection("licenses");
      const snapshot = await licensesRef.get();

      const items = [];
      snapshot.forEach(doc => {
        const data = doc.data();

        const expiresAt = toDate(data.expiresAt);
        const expired = expiresAt ? expiresAt.getTime() < Date.now() : false;

        items.push({
          licenseKey: data.licenseKey,
          ownerEmail: data.ownerEmail || "",
          status: data.status || "unused",
          plan: data.plan || null,
          expiresAt: expiresAt ? expiresAt.toISOString() : null,
          expired,
          deviceId: data.deviceId || null,
          deviceName: data.deviceName || null,
          products: data.products || null,
          firstActivated: toDate(data.firstActivated),
          lastCheckin: toDate(data.lastCheckin)
        });
      });

      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error("Licenses list error:", err);
      res.status(500).json({ ok: false, message: "Database error" });
    }
  });
}
