/**
 * Normalizes phone numbers to E.164 format with sensible defaults.
 * Ported from the edge function normalization logic.
 */
export function normalizePhoneNumber(rawPhone: string, defaultCountry = "91"): string | null {
  const raw = String(rawPhone || "").trim();
  const startsWithPlus = raw.startsWith("+");
  const startsWith00 = raw.startsWith("00");
  const onlyDigits = raw.replace(/\D/g, "");

  let digits = onlyDigits;

  // If starts with 00, treat as international without plus
  if (startsWith00 && onlyDigits.length > 2) {
    digits = onlyDigits.substring(2);
  }

  let formattedPhone = "";
  if (startsWithPlus) {
    formattedPhone = "+" + digits;
  } else if (digits.length === 10) {
    formattedPhone = `+${defaultCountry}${digits}`;
  } else if (raw.startsWith("0") && !raw.startsWith("00") && digits.length === 11) {
    const local10 = digits.substring(1);
    formattedPhone = `+${defaultCountry}${local10}`;
    digits = `${defaultCountry}${local10}`;
  } else if (digits.length >= 11 && digits.length <= 15) {
    formattedPhone = "+" + digits;
  }

  if (!formattedPhone || digits.length < 10 || digits.length > 15) {
    return null;
  }

  return formattedPhone;
}
