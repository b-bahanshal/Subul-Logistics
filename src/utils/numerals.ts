const EASTERN_ARABIC_DIGITS = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_DIGITS = /[\u06F0-\u06F9]/g;

/**
 * Converts any Eastern Arabic (٠-٩) or Persian (۰-۹) digits into Western English digits (0-9).
 */
export function toEnglishDigits(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(EASTERN_ARABIC_DIGITS, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_DIGITS, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/**
 * Formats a numeric value using English (Latin) digits with optional decimals.
 */
export function formatNumberEn(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return toEnglishDigits(
    safe.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      numberingSystem: 'latn',
    } as Intl.NumberFormatOptions)
  );
}
