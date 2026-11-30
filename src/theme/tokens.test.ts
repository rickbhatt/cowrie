import {
  CATEGORY_COLOR_KEYS,
  categoryColor,
  isCategoryColor,
} from "./categories";
import { COLORS } from "./colors";

// Read global.css next to src/theme without pulling in Node typings.
const { readFileSync } = jest.requireActual<{
  readFileSync(path: string, encoding: "utf8"): string;
}>("fs");
const testPath = expect.getState().testPath ?? "";
const css = readFileSync(
  testPath.replace(/theme[\\/]tokens\.test\.ts$/, "global.css"),
  "utf8",
);

/** `--color-brand-soft: #EEEBFF;` → { brandSoft: "#eeebff" } for every colour var in `block`. */
function colorVars(block: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [, name, value] of block.matchAll(
    /--color-([a-z0-9-]+):\s*([^;]+);/g,
  )) {
    const key = name.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
    vars[key] = value.trim().toLowerCase();
  }
  return vars;
}

function lowercased(colors: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(colors).map(([k, v]) => [k, v.toLowerCase()]),
  );
}

function block(start: RegExp): string {
  const match = start.exec(css);
  if (!match) throw new Error(`block ${start} not found in global.css`);
  // Each block's colour vars end before its first closing brace.
  return css.slice(match.index, css.indexOf("}", match.index));
}

/** WCAG contrast ratio of two opaque `#RRGGBB` colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("colour tokens", () => {
  it("global.css light values match COLORS.light", () => {
    expect(colorVars(block(/@theme\s*\{/))).toEqual(lowercased(COLORS.light));
  });

  it("global.css dark values match COLORS.dark", () => {
    expect(colorVars(block(/prefers-color-scheme:\s*dark/))).toEqual(
      lowercased(COLORS.dark),
    );
  });

  it.each(["light", "dark"] as const)(
    "body text passes 4.5:1 on the %s surfaces",
    (scheme) => {
      const c = COLORS[scheme];
      for (const surface of [c.background, c.card, c.sheet, c.raised]) {
        expect(contrast(c.foreground, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.mutedForeground, surface)).toBeGreaterThanOrEqual(
          4.5,
        );
      }
      expect(contrast(c.onAccent, c.primary)).toBeGreaterThanOrEqual(4.5);
      // Snackbar: ink message on each pastel, white glyph on each badge.
      for (const tone of ["Success", "Error", "Info"] as const) {
        const soft = c[`snackbar${tone}Soft`];
        expect(contrast(c.snackbarForeground, soft)).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(
          contrast("#FFFFFF", c[`snackbar${tone}`]),
        ).toBeGreaterThanOrEqual(4.5);
      }
      // Disabled labels are exempt (WCAG 1.4.3) and sit just under 4.5 on the boards.
    },
  );

  it("light and dark define the same tokens", () => {
    expect(Object.keys(COLORS.dark).sort()).toEqual(
      Object.keys(COLORS.light).sort(),
    );
  });
});

describe("categoryColor", () => {
  it("returns the solid tone, its glyph colour and the pastel tint", () => {
    expect(categoryColor("orange", "light")).toEqual({
      solid: "#F26B2A",
      glyph: "#111214",
      pastel: "#FFD9C2",
    });
  });

  it("uses the same hue in both schemes", () => {
    for (const key of CATEGORY_COLOR_KEYS) {
      expect(categoryColor(key, "dark")).toEqual(categoryColor(key, "light"));
    }
  });

  it("falls back to neutral tokens for an unknown key", () => {
    expect(categoryColor("nope", "light")).toEqual({
      solid: COLORS.light.raised,
      glyph: COLORS.light.mutedForeground,
      pastel: COLORS.light.raised,
    });
    expect(categoryColor("toString", "dark")).toEqual({
      solid: COLORS.dark.raised,
      glyph: COLORS.dark.mutedForeground,
      pastel: COLORS.dark.raised,
    });
  });

  it("pairs each solid tone with a glyph colour that passes 4.5:1", () => {
    for (const key of CATEGORY_COLOR_KEYS) {
      const { solid, glyph } = categoryColor(key, "light");
      expect(contrast(solid, glyph)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("has the nine canvas hues", () => {
    expect(CATEGORY_COLOR_KEYS).toHaveLength(9);
    expect(CATEGORY_COLOR_KEYS.every(isCategoryColor)).toBe(true);
  });
});
