/**
 * Money is stored and computed as integer paise (₹1 = 100 paise) and shown as INR with
 * Indian digit grouping: ₹1,25,000. Pure functions, no Intl (Hermes locale data varies).
 */

/** An amount in paise. Always a safe integer. */
export type Paise = number;

export const RUPEE = "₹";

function assertPaise(paise: number): void {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError(`Expected an integer amount of paise, got ${paise}`);
  }
}

/**
 * Rupees (a number, e.g. from a constant) to paise, rounded to the nearest paisa.
 * For user input use `parseRupees`, which works on the digits and has no float error.
 */
export function rupeesToPaise(rupees: number): Paise {
  if (!Number.isFinite(rupees))
    throw new RangeError(`Expected a finite amount, got ${rupees}`);
  const paise = Math.round(rupees * 100);
  return paise === 0 ? 0 : paise; // no -0
}

export function paiseToRupees(paise: Paise): number {
  assertPaise(paise);
  return paise / 100;
}

/**
 * Groups a string of digits the Indian way: the last three digits, then pairs.
 * "125000" → "1,25,000", "10000000" → "1,00,00,000".
 */
export function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  return rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree;
}

export type FormatINROptions = {
  /**
   * "auto" (default) shows paise only when there are some (₹420, ₹420.50);
   * "always" always shows two decimals; "never" rounds to the nearest rupee.
   */
  decimals?: "auto" | "always" | "never";
  /** "always" prefixes positive amounts with "+" (income rows: +₹40,000). */
  sign?: "auto" | "always";
  /** Leave out the ₹ symbol (amount inputs, compact labels). */
  symbol?: boolean;
};

/** Formats paise as INR: 12500000 → "₹1,25,000"; 12345 → "₹123.45"; -145000 → "-₹1,450". */
export function formatINR(
  paise: Paise,
  options: FormatINROptions = {},
): string {
  assertPaise(paise);
  const { decimals = "auto", sign = "auto", symbol = true } = options;

  const negative = paise < 0;
  let abs = Math.abs(paise);
  if (decimals === "never") abs = Math.round(abs / 100) * 100; // half away from zero

  const rupees = Math.floor(abs / 100);
  const fraction = abs % 100;
  const showFraction =
    decimals === "always" || (decimals === "auto" && fraction !== 0);

  let body = groupIndian(String(rupees));
  if (showFraction) body += "." + String(fraction).padStart(2, "0");

  const prefix = abs === 0 ? "" : negative ? "-" : sign === "always" ? "+" : "";
  return prefix + (symbol ? RUPEE : "") + body;
}

/**
 * Whole rupees, shortened for chart labels: ₹800, ₹18.4k, ₹46k, ₹1.25L, ₹2.5Cr (thousands,
 * lakhs, crores, up to two significant decimals and no trailing zeros). Negative amounts
 * keep their sign.
 */
export function formatINRCompact(paise: Paise): string {
  assertPaise(paise);
  const rupees = Math.round(Math.abs(paise) / 100);
  const sign = rupees !== 0 && paise < 0 ? "-" : "";
  if (rupees < 1_000) return `${sign}${RUPEE}${rupees}`;
  // Thousands go up to 99.9k and lakhs to 99.99L; rounding past that moves up a unit.
  const units = [
    { size: 1_000, suffix: "k", places: 1 },
    { size: 100_000, suffix: "L", places: 2 },
    { size: 10_000_000, suffix: "Cr", places: 2 },
  ];
  for (const [i, { size, suffix, places }] of units.entries()) {
    // Rounded in integers: toFixed would turn 1.45 into "1.4".
    const scale = 10 ** places;
    const value = Math.round((rupees * scale) / size) / scale;
    if (value < 100 || i === units.length - 1) {
      return `${sign}${RUPEE}${value}${suffix}`;
    }
  }
  return `${sign}${RUPEE}${rupees}`; // unreachable: the last unit always returns
}

/** Whole-rupee digits an amount field takes: up to ₹99,99,99,999 (just under 100 crore). */
export const MAX_AMOUNT_DIGITS = 9;

/**
 * Parses a rupee amount typed by the user into paise. Accepts grouping commas, spaces and a
 * leading ₹, and up to two decimals: "1,25,000.5" → 12500050. Returns null for anything
 * else (empty, negative, letters, three decimals, too large).
 */
export function parseRupees(input: string): Paise | null {
  const cleaned = input.replace(/[\s,]/g, "").replace(/^₹/, "");
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, whole, fraction = ""] = match;
  if (whole === "" && fraction === "") return null;

  const paise = Number(whole || "0") * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(paise) ? paise : null;
}

/**
 * Re-formats an amount field as the user types, with Indian grouping and no symbol:
 * "125000.5" → "1,25,000.5". Drops anything that isn't a digit or the first ".", keeps at
 * most two decimals and strips leading zeros. Returns "" for an empty field. Keeps at most
 * `MAX_AMOUNT_DIGITS` whole digits, so a field can't grow past ₹99,99,99,999.99.
 */
export function formatAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  const whole = (dot === -1 ? cleaned : cleaned.slice(0, dot))
    .replace(/^0+(?=\d)/, "")
    .slice(0, MAX_AMOUNT_DIGITS);
  if (dot === -1) return groupIndian(whole);

  const fraction = cleaned
    .slice(dot + 1)
    .replace(/\./g, "")
    .slice(0, 2);
  return groupIndian(whole || "0") + "." + fraction;
}
