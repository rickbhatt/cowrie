import {
  formatAmountInput,
  formatINR,
  formatINRCompact,
  groupIndian,
  paiseToRupees,
  parseRupees,
  rupeesToPaise,
} from "./money";

describe("rupeesToPaise / paiseToRupees", () => {
  it("converts both ways", () => {
    expect(rupeesToPaise(125000)).toBe(12500000);
    expect(rupeesToPaise(420.5)).toBe(42050);
    expect(paiseToRupees(42050)).toBe(420.5);
  });

  it("rounds float error to the nearest paisa", () => {
    expect(rupeesToPaise(0.1 + 0.2)).toBe(30);
    expect(rupeesToPaise(19.99)).toBe(1999);
  });

  it("never returns -0", () => {
    expect(Object.is(rupeesToPaise(-0.001), 0)).toBe(true);
  });

  it("rejects non-finite rupees and non-integer paise", () => {
    expect(() => rupeesToPaise(Number.NaN)).toThrow(RangeError);
    expect(() => paiseToRupees(1.5)).toThrow(RangeError);
  });
});

describe("groupIndian", () => {
  it.each([
    ["0", "0"],
    ["999", "999"],
    ["1000", "1,000"],
    ["30000", "30,000"],
    ["125000", "1,25,000"],
    ["1000000", "10,00,000"],
    ["10000000", "1,00,00,000"],
    ["123456789", "12,34,56,789"],
  ])("%s → %s", (digits, expected) => {
    expect(groupIndian(digits)).toBe(expected);
  });
});

describe("formatINR", () => {
  it("uses Indian grouping", () => {
    expect(formatINR(12500000)).toBe("₹1,25,000");
    expect(formatINR(4600000)).toBe("₹46,000");
    expect(formatINR(42000)).toBe("₹420");
    expect(formatINR(1000000000)).toBe("₹1,00,00,000");
  });

  it("formats zero", () => {
    expect(formatINR(0)).toBe("₹0");
    expect(formatINR(0, { sign: "always" })).toBe("₹0");
  });

  it("shows paise only when there are some (decimals: auto)", () => {
    expect(formatINR(12500050)).toBe("₹1,25,000.50");
    expect(formatINR(12345)).toBe("₹123.45");
    expect(formatINR(5)).toBe("₹0.05");
  });

  it("always shows two decimals with decimals: always", () => {
    expect(formatINR(12500000, { decimals: "always" })).toBe("₹1,25,000.00");
  });

  it("rounds to the nearest rupee with decimals: never", () => {
    expect(formatINR(12349, { decimals: "never" })).toBe("₹123");
    expect(formatINR(12350, { decimals: "never" })).toBe("₹124");
    expect(formatINR(-12350, { decimals: "never" })).toBe("-₹124");
    expect(formatINR(49, { decimals: "never" })).toBe("₹0");
    expect(formatINR(-49, { decimals: "never" })).toBe("₹0");
  });

  it("prefixes signs", () => {
    expect(formatINR(4000000, { sign: "always" })).toBe("+₹40,000");
    expect(formatINR(-145000)).toBe("-₹1,450");
    expect(formatINR(-145000, { sign: "always" })).toBe("-₹1,450");
  });

  it("can leave out the symbol", () => {
    expect(formatINR(12500000, { symbol: false })).toBe("1,25,000");
  });

  it("rejects non-integer paise", () => {
    expect(() => formatINR(10.5)).toThrow(RangeError);
  });
});

describe("parseRupees", () => {
  it.each([
    ["125000", 12500000],
    ["1,25,000", 12500000],
    ["₹1,25,000", 12500000],
    [" 1,25,000.5 ", 12500050],
    ["1,25,000.50", 12500050],
    ["420.05", 42005],
    ["0.5", 50],
    [".5", 50],
    ["12.", 1200],
    ["0", 0],
  ])("%j → %d paise", (input, expected) => {
    expect(parseRupees(input)).toBe(expected);
  });

  it.each([
    "",
    " ",
    ".",
    "₹",
    "abc",
    "12a",
    "-5",
    "1.234",
    "1.2.3",
    "99999999999999999",
  ])("%j → null", (input) => {
    expect(parseRupees(input)).toBeNull();
  });
});

describe("formatAmountInput", () => {
  it.each([
    ["", ""],
    ["5", "5"],
    ["125000", "1,25,000"],
    ["1,2500", "12,500"],
    ["125000.", "1,25,000."],
    ["125000.5", "1,25,000.5"],
    ["125000.567", "1,25,000.56"],
    ["1.2.3", "1.23"],
    [".", "0."],
    [".5", "0.5"],
    ["007", "7"],
    ["0", "0"],
    ["00.5", "0.5"],
    ["₹ 1a2", "12"],
    ["9999999999", "99,99,99,999"],
    ["0001234567890.5", "12,34,56,789.5"],
  ])("%j → %j", (raw, expected) => {
    expect(formatAmountInput(raw)).toBe(expected);
  });

  it("round-trips through parseRupees", () => {
    expect(parseRupees(formatAmountInput("125000.5"))).toBe(12500050);
  });
});

describe("formatINRCompact", () => {
  it("keeps amounts under a thousand whole", () => {
    expect(formatINRCompact(0)).toBe("₹0");
    expect(formatINRCompact(80_000)).toBe("₹800");
    expect(formatINRCompact(99_949)).toBe("₹999");
  });

  it("shortens thousands, lakhs and crores", () => {
    expect(formatINRCompact(1_840_000)).toBe("₹18.4k");
    expect(formatINRCompact(4_600_000)).toBe("₹46k");
    expect(formatINRCompact(12_500_000)).toBe("₹1.25L");
    expect(formatINRCompact(15_000_000)).toBe("₹1.5L");
    expect(formatINRCompact(2_500_000_000)).toBe("₹2.5Cr");
  });

  it("moves up a unit when rounding reaches 100", () => {
    expect(formatINRCompact(9_996_000)).toBe("₹1L");
    expect(formatINRCompact(999_999_900)).toBe("₹1Cr");
  });

  it("keeps the sign of negative amounts", () => {
    expect(formatINRCompact(-145_000)).toBe("-₹1.5k");
    expect(formatINRCompact(-20)).toBe("₹0");
  });
});
