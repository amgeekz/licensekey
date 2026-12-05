import crypto from "crypto";

const password = process.argv[2] || process.env.OWNER_PASSWORD;

if (!password) {
  console.error("Usage: node scripts/hash-password.js <password>");
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(password, salt, 64);

console.log(`scrypt$${salt.toString("hex")}$${hash.toString("hex")}`);
