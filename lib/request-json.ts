export type BoundedJsonResult<T extends Record<string, unknown>> =
  | { ok: true; value: T }
  | { ok: false; status: number; error: string };

/** Read a JSON object with a hard streaming byte limit before parsing. */
export async function readBoundedJsonObject<T extends Record<string, unknown>>(
  request: Request,
  maxBytes: number
): Promise<BoundedJsonResult<T>> {
  if (!Number.isInteger(maxBytes) || maxBytes < 1) {
    return { ok: false, status: 500, error: "Invalid request size configuration." };
  }
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, status: 400, error: "Request body is required." };

  const decoder = new TextDecoder();
  let body = "";
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413, error: "Request body is too large." };
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    const parsed: unknown = JSON.parse(body);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "Request body must be a JSON object." };
    }
    return { ok: true, value: parsed as T };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON body." };
  }
}
