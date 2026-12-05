/**
 * Shared input checks.
 *
 * Every rule here must match the database exactly, so the user sees a
 * friendly message before Postgres ever refuses the value. The phone rule
 * mirrors is_valid_phone() in supabase/migrations/006_phone.sql.
 */

const PHONE_PATTERN = /^\+?[0-9][0-9 -]*[0-9]$/

export const PHONE_ERROR =
  'Enter a valid phone number between 7 and 20 characters'

/** Trims surrounding spaces. Use the result as the value you save. */
export function normalizePhone(input: unknown): string {
  return String(input ?? '').trim()
}

/**
 * True for 7 to 20 characters: digits, an optional leading +, and spaces
 * or dashes between digits. Examples that pass: 03001234567,
 * +92 300 1234567, +92-300-1234567, 021 3456 7890.
 */
export function isValidPhone(input: unknown): boolean {
  const phone = normalizePhone(input)
  return (
    phone.length >= 7 && phone.length <= 20 && PHONE_PATTERN.test(phone)
  )
}

/**
 * Convenience for server actions: returns the cleaned number, or an error
 * message to show under the field.
 *
 *   const result = checkPhone(formData.get('phone'))
 *   if (!result.ok) fail(result.error)
 *   // result.phone is safe to save
 */
export function checkPhone(
  input: unknown
): { ok: true; phone: string } | { ok: false; error: string } {
  const phone = normalizePhone(input)
  if (!phone) return { ok: false, error: 'Phone number is required' }
  if (!isValidPhone(phone)) return { ok: false, error: PHONE_ERROR }
  return { ok: true, phone }
}
