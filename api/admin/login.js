import jwt from "jsonwebtoken";
import checkAdmin from "./_checkAdmin.js";
import rateLimit, { clearRateLimit } from "./_rateLimit.js";
import { applyCommon } from "../../lib/security.js";

export default async function handler(req, res) {
  if (applyCommon(req, res, "POST, OPTIONS")) return;

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  if (!rateLimit(req, res)) return;

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ ok: false, message: "Server misconfigured" });
  }

  const adminKey = req.headers["x-admin-key"] || "";
  const valid = await checkAdmin(adminKey);

  if (!valid) {
    return res.status(401).json({
      ok: false,
      message: "Invalid admin password"
    });
  }

  clearRateLimit(req);

  const token = jwt.sign(
    {
      role: "admin",
      timestamp: Date.now()
    },
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );

  return res.status(200).json({
    ok: true,
    message: "Login berhasil",
    token: token
  });
}
