const attempts = new Map();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const MAX_ENTRIES = 5000;

function getIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : String(forwarded || "");
  const ip = raw.split(",")[0].trim();
  return ip || (req.socket && req.socket.remoteAddress) || "unknown";
}

export function clearRateLimit(req) {
  attempts.delete(getIp(req));
}

export default function rateLimit(req, res) {
  const ip = getIp(req);
  const now = Date.now();

  if (attempts.size > MAX_ENTRIES) attempts.clear();

  const record = attempts.get(ip);

  if (!record || now - record.first > WINDOW_MS) {
    attempts.set(ip, { count: 1, first: now });
    return true;
  }

  record.count += 1;

  if (record.count > MAX_ATTEMPTS) {
    const retryAfter = Math.ceil((WINDOW_MS - (now - record.first)) / 1000);
    res.setHeader("Retry-After", String(retryAfter));
    res.status(429).json({
      ok: false,
      message: "Terlalu banyak percobaan login. Coba lagi nanti.",
      retryAfter
    });
    return false;
  }

  return true;
}
