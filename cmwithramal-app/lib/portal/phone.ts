/**
 * Normalize a Sri Lankan mobile phone number to Text.lk & DB format: 947XXXXXXXX
 * Accepts: 0771234567, 771234567, 94771234567, +94771234567 (with spaces/dashes)
 */
export function normalizeSriLankaPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()+]/g, "");

  if (/^07[0-9]{8}$/.test(digits)) {
    return `94${digits.slice(1)}`;
  }
  if (/^7[0-9]{8}$/.test(digits)) {
    return `94${digits}`;
  }
  if (/^947[0-9]{8}$/.test(digits)) {
    return digits;
  }
  return null;
}

export function formatSriLankaPhone(normalized: string): string {
  if (/^947[0-9]{8}$/.test(normalized)) {
    const local = `0${normalized.slice(2)}`;
    return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  return normalized;
}
