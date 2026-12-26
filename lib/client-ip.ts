import { isIP } from "node:net";

/**
 * Resolve a single client IP only from a header explicitly configured as
 * proxy-controlled. The hosting proxy must overwrite this header; the app
 * cannot establish that trust relationship by itself.
 */
export function getTrustedClientIp(
  configuredHeader: string | undefined,
  headerValue: string | null,
  isProduction: boolean
): string | null {
  const name = configuredHeader?.trim().toLowerCase() ?? "";
  if (!/^[a-z0-9-]+$/.test(name)) {
    return isProduction ? null : "127.0.0.1";
  }
  const value = headerValue?.trim() ?? "";
  if (!value) return isProduction ? null : "127.0.0.1";
  return isIP(value) ? value : null;
}
