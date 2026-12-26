type LogLevel = "info" | "warn" | "error";

/**
 * Emit allowlisted operational metadata only. Never pass report text, submitted
 * URLs, IP addresses, tokens, indicator values, or user identifiers here.
 */
export function logOperationalEvent(
  event: string,
  level: LogLevel = "info",
  details?: { code?: string; status?: number }
) {
  const safeEvent = event.replace(/[^a-z0-9_.-]/gi, "_").slice(0, 80);
  const safeDetails = details ? {
    ...(details.code ? { code: details.code.replace(/[^a-z0-9_.-]/gi, "_").slice(0, 40) } : {}),
    ...(typeof details.status === "number" && Number.isInteger(details.status) ? { status: details.status } : {}),
  } : undefined;
  const entry = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event: safeEvent,
    ...(safeDetails ? { details: safeDetails } : {}),
  });
  if (level === "error") console.error(entry);
  else if (level === "warn") console.warn(entry);
  else console.info(entry);
}
