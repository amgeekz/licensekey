import crypto from "crypto";
import { safeEqual } from "../../lib/security.js";

function verifyScrypt(password, stored) {
  const parts = String(stored).trim().split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;

  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  if (!salt.length || !expected.length) return false;

  const actual = crypto.scryptSync(String(password), salt, expected.length);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export default async function checkAdmin(key) {
  const provided = typeof key === "string" ? key : "";
  if (!provided) return false;

  const hash = process.env.OWNER_PASSWORD_HASH;
  if (hash) return verifyScrypt(provided, hash);

  const realKey = process.env.OWNER_PASSWORD;
  if (!realKey) return false;

  return safeEqual(provided, realKey);
}
