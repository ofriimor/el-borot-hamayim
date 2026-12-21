/** An Israeli mobile number in any common spelling → +9725XXXXXXXX, or null. Other countries are not texted. */
export function israeliMobile(input: string): string | null {
  const d = input.replace(/[^\d+]/g, "").replace(/^(\+|00)/, "");
  const local = d.startsWith("972") ? d.slice(3).replace(/^0/, "") : d.replace(/^0/, "");
  return /^5\d{8}$/.test(local) ? `+972${local}` : null;
}
/** +972501234567 → 050-123-4567 */
export const showPhone = (e164: string) => e164.replace(/^\+?972(\d{2})(\d{3})(\d{4})$/, "0$1-$2-$3");
