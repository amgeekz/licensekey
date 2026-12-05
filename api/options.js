import { applyCommon } from "../lib/security.js";

export default async function handler(req, res) {
  if (applyCommon(req, res, "GET, POST, OPTIONS")) return;
  res.status(200).json({ ok: true });
}
