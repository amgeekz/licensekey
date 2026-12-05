import crypto from "crypto";
import { db } from "../../lib/firebaseAdmin.js";
import verifyToken from "./_verifyToken.js";
import { applyCommon, isValidStatus } from "../../lib/security.js";
import { isPlan, getPlan, computeExpiry } from "../../lib/plans.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_COUNT = 500;

function segment(length) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function makeKey(prefix) {
  return `${prefix}-${segment(4)}-${segment(4)}`;
}

export default async function handler(req, res) {
  if (applyCommon(req, res, "POST, OPTIONS")) return;

  await verifyToken(req, res, async () => {
    if (req.method !== "POST") {
      return res.status(405).json({ ok: false, message: "Method not allowed" });
    }

    try {
      const body = req.body || {};

      const requested = parseInt(body.count, 10);
      if (!Number.isFinite(requested) || requested < 1) {
        return res.status(400).json({ ok: false, message: "count tidak valid" });
      }
      const count = Math.min(requested, MAX_COUNT);

      const prefix =
        String(body.prefix || "GEEKZ")
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 16) || "GEEKZ";

      const ownerEmail =
        typeof body.ownerEmail === "string" ? body.ownerEmail.trim().slice(0, 200) : "";

      const status = body.status && isValidStatus(body.status) ? body.status : "unused";
      const plan = body.plan && isPlan(body.plan) ? body.plan : null;

      let expiresAt = null;
      if (body.durationDays !== undefined && body.durationDays !== null && body.durationDays !== "") {
        const days = Number(body.durationDays);
        if (days > 0) expiresAt = computeExpiry(days);
      } else if (plan) {
        expiresAt = computeExpiry(getPlan(plan).durationDays);
      }

      const generated = new Set();
      const keys = [];

      while (keys.length < count) {
        const key = makeKey(prefix);
        if (generated.has(key)) continue;
        generated.add(key);
        keys.push(key);
      }

      const refs = keys.map(key => db.collection("licenses").doc(key));
      const snapshots = await db.getAll(...refs);
      const taken = new Set(
        snapshots.filter(snapshot => snapshot.exists).map(snapshot => snapshot.id)
      );

      const finalKeys = keys.filter(key => !taken.has(key));

      while (finalKeys.length < count) {
        const key = makeKey(prefix);
        if (generated.has(key)) continue;
        const snapshot = await db.collection("licenses").doc(key).get();
        if (snapshot.exists) continue;
        generated.add(key);
        finalKeys.push(key);
      }

      const batch = db.batch();
      const now = new Date();

      finalKeys.forEach(key => {
        const ref = db.collection("licenses").doc(key);
        const payload = {
          licenseKey: key,
          ownerEmail,
          status,
          products: null,
          createdAt: now,
          updatedAt: now
        };
        if (plan) payload.plan = plan;
        if (expiresAt) payload.expiresAt = expiresAt;
        batch.set(ref, payload, { merge: true });
      });

      await batch.commit();

      return res.status(200).json({
        ok: true,
        count: finalKeys.length,
        keys: finalKeys,
        plan,
        expiresAt: expiresAt ? expiresAt.toISOString() : null
      });
    } catch (err) {
      console.error("bulk-generate error:", err);
      return res.status(500).json({ ok: false, message: "Server error" });
    }
  });
}
