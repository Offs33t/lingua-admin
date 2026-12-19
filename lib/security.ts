const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

/**
 * Validates and normalizes an http(s) URL.
 * Automatically prepends https:// for common schemeless links (e.g. youtu.be/..., www.youtube.com/...).
 * Rejects javascript:, data:, or other unsafe schemes.
 */
export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  let trimmed = String(raw ?? "").trim();
  if (!trimmed) return null;

  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
