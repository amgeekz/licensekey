import crypto from "crypto";

const PRODUCTS = ["digiflazz", "whatsapp", "telegram"];
const STATUSES = ["unused", "active", "disabled"];

export function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
}

export function allowedOrigin(req) {
  const raw = process.env.ALLOWED_ORIGIN || "*";
  if (raw.trim() === "*") return "*";

  const list = raw
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);

  const origin = req.headers.origin || "";
  if (list.includes(origin)) return origin;
  return list[0] || "*";
}

export function setCors(req, res, methods = "GET, POST, OPTIONS") {
  res.setHeader("Access-Control-Allow-Origin", allowedOrigin(req));
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Admin-Key, X-Admin-Token");
  res.setHeader("Access-Control-Max-Age", "86400");
  setSecurityHeaders(res);
}

export function applyCommon(req, res, methods = "GET, POST, OPTIONS") {
  setCors(req, res, methods);
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}

export function isValidLicenseKey(key) {
  return (
    typeof key === "string" &&
    key.length >= 3 &&
    key.length <= 128 &&
    !key.includes("/")
  );
}

export function isValidProduct(product) {
  return PRODUCTS.includes(product);
}

export function isValidStatus(status) {
  return STATUSES.includes(status);
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function normalizeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (isNaN(date.getTime())) return null;
  return date;
}
