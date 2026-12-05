import jwt from "jsonwebtoken";

export default function verifyToken(req, res, next) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ ok: false, message: "Server misconfigured" });
  }

  const token = req.headers["x-admin-token"] || "";
  if (!token) {
    return res.status(401).json({ ok: false, message: "Token required" });
  }

  try {
    const decoded = jwt.verify(token, secret);
    if (decoded.role !== "admin") {
      return res.status(401).json({ ok: false, message: "Invalid token role" });
    }
    req.admin = decoded;
    return next();
  } catch (error) {
    return res.status(401).json({ ok: false, message: "Invalid or expired token" });
  }
}
