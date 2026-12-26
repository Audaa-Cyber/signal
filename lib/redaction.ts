const SECRET_ASSIGNMENT = /\b(password|passcode|otp|one[-_ ]?time code|api[-_ ]?key|access[-_ ]?token|secret|private[-_ ]?key|card number|account number|payment id)\s*[:=]\s*[^\s,;]+/gi;
const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE = /(?<!\w)(?:\+?\d[\d\s().-]{8,}\d)(?!\w)/g;
const URL_SECRET = /([?&](?:token|key|secret|password|auth|session)=)[^&#\s]+/gi;

/**
 * Conservative display-only redaction for public summaries.
 * Keep the original submission unchanged in the analyst-only evidence store.
 */
export function redactPublicText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(URL_SECRET, "$1[redacted]")
    .replace(SECRET_ASSIGNMENT, (_match, label: string) => label + "=[redacted]")
    .replace(EMAIL, "[redacted email]")
    .replace(PHONE, "[redacted phone]");
}
