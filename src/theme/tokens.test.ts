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

describe("colour tokens", () => {
  it("global.css light values match COLORS.light", () => {
    expect(colorVars(block(/@theme\s*\{/))).toEqual(lowercased(COLORS.light));
  });

  it("global.css dark values match COLORS.dark", () => {
    expect(colorVars(block(/prefers-color-scheme:\s*dark/))).toEqual(
      lowercased(COLORS.dark),
    );
  });

  it("light and dark define the same tokens", () => {
    expect(Object.keys(COLORS.dark).sort()).toEqual(
      Object.keys(COLORS.light).sort(),
    );
  });
});

describe("categoryColor", () => {
  it("uses the base tone on the soft tint in light mode", () => {
    expect(categoryColor("orange", "light")).toEqual({
      fg: "#D9622B",
      soft: "#FDEEE4",
    });
  });

  it("uses the bright tone, and that tone at 14% alpha for the tile, in dark mode", () => {
    expect(categoryColor("orange", "dark")).toEqual({
      fg: "#FF9A62",
      soft: "#FF9A6224",
    });
  });

  it("falls back to neutral tokens for an unknown key", () => {
    expect(categoryColor("nope", "light")).toEqual({
      fg: COLORS.light.mutedForeground,
      soft: COLORS.light.raised,
    });
    expect(categoryColor("toString", "dark")).toEqual({
      fg: COLORS.dark.mutedForeground,
      soft: COLORS.dark.raised,
    });
  });

  it("has the nine canvas hues", () => {
    expect(CATEGORY_COLOR_KEYS).toHaveLength(9);
    expect(CATEGORY_COLOR_KEYS.every(isCategoryColor)).toBe(true);
  });
});
