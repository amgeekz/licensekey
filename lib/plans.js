export const PLANS = {
  trial: { label: "Trial", maxProducts: 1, durationDays: 7 },
  basic: { label: "Basic", maxProducts: 1, durationDays: 30 },
  pro: { label: "Pro", maxProducts: 3, durationDays: 30 },
  enterprise: { label: "Enterprise", maxProducts: 3, durationDays: 365 }
};

export function isPlan(name) {
  return Object.prototype.hasOwnProperty.call(PLANS, name);
}

export function getPlan(name) {
  return isPlan(name) ? PLANS[name] : null;
}

export function computeExpiry(durationDays, base = new Date()) {
  const days = Number(durationDays);
  if (!Number.isFinite(days) || days <= 0) return null;
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}
