/**
 * Shared 4-digit Delivery Handover PIN helpers.
 * Ensures consistent zero-padded string formatting and deterministic backfill
 * for older/seeded orders that may lack a stored deliveryPin.
 */

function normalizeDeliveryPin(pin) {
  if (pin === null || pin === undefined) return '';
  const digits = String(pin).trim().replace(/\D/g, '');
  if (!digits) return '';
  return digits.slice(-4).padStart(4, '0');
}

function deriveDeterministicPin(order) {
  const seed = String(order?._id || order?.orderId || '').trim();
  if (!seed) return '0000';
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 10000;
  }
  return String(hash).padStart(4, '0');
}

function resolveOrderDeliveryPin(order) {
  const normalized = normalizeDeliveryPin(order?.deliveryPin);
  if (normalized) return normalized;
  return deriveDeterministicPin(order);
}

function verifyDeliveryPin(enteredPin, order) {
  const cleanEntered = String(enteredPin ?? '').trim();
  if (!/^\d{4}$/.test(cleanEntered)) return false;
  const expectedPin = String(resolveOrderDeliveryPin(order)).trim().padStart(4, '0');
  return cleanEntered === expectedPin;
}

module.exports = {
  normalizeDeliveryPin,
  deriveDeterministicPin,
  resolveOrderDeliveryPin,
  verifyDeliveryPin,
};
