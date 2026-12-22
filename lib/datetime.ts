const CAIRO_TZ = "Africa/Cairo";

/**
 * Returns the Cairo UTC offset in minutes for a given UTC Date instance
 * (handles Egypt DST +02:00 / +03:00 accurately).
 */
function getCairoOffsetMinutes(utcDate: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(utcDate);

  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  const hour = get("hour") === 24 ? 0 : get("hour");
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    hour,
    get("minute"),
    get("second")
  );
  return Math.round((asUtc - utcDate.getTime()) / 60000);
}

/**
 * Converts an HTML `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`)
 * interpreted in Africa/Cairo local time into a UTC ISO-8601 string.
 */
export function cairoLocalInputToUtcIso(
  raw: string | null | undefined
): string | null {
  const value = String(raw ?? "").trim();
  if (!value) return null;

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (!match) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }

  const [, y, m, d, hh, mm, ss] = match;
  const wallUtcGuess = Date.UTC(
    Number(y),
    Number(m) - 1,
    Number(d),
    Number(hh),
    Number(mm),
    Number(ss ?? "0")
  );

  // Two-pass offset refinement handles DST boundary transitions cleanly
  let offsetMin = getCairoOffsetMinutes(new Date(wallUtcGuess));
  let utcMs = wallUtcGuess - offsetMin * 60000;
  const refinedOffset = getCairoOffsetMinutes(new Date(utcMs));
  if (refinedOffset !== offsetMin) {
    offsetMin = refinedOffset;
    utcMs = wallUtcGuess - offsetMin * 60000;
  }

  return new Date(utcMs).toISOString();
}

/**
 * Converts a stored UTC ISO string to `YYYY-MM-DDTHH:mm` in Africa/Cairo time
 * for `<input type="datetime-local">`.
 */
export function utcIsoToCairoLocalInput(
  iso: string | null | undefined
): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAIRO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

export function formatCairoDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: CAIRO_TZ,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
