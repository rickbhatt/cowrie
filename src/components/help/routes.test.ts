import { readdirSync } from "node:fs";
import { join } from "node:path";

import { HELP_SCREENS } from "./content";
import { helpScreenFor, HELP_ROUTES, ROUTES_WITHOUT_HELP } from "./routes";

/** Every screen file under `src/app/`, as the route its segments join to. */
function appRoutes(dir: string, parents: string[] = []): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return appRoutes(join(dir, entry.name), [...parents, entry.name]);
    }
    // +native-intent only rewrites incoming links.
    if (entry.name.startsWith("+")) return [];
    const name = entry.name.replace(/\.tsx$/, "");
    if (name === "_layout") return [];
    return [(name === "index" ? parents : [...parents, name]).join("/")];
  });
}

describe("help routes", () => {
  const routes = appRoutes(join(__dirname, "../../app"));

  it("covers every screen, or leaves it out on purpose", () => {
    expect(
      [...Object.keys(HELP_ROUTES), ...ROUTES_WITHOUT_HELP].sort(),
    ).toEqual(routes.sort());
  });

  it("gives every help screen a route", () => {
    // Join a ledger has one help for its two steps.
    expect([...new Set(Object.values(HELP_ROUTES))].sort()).toEqual(
      Object.keys(HELP_SCREENS).sort(),
    );
  });

  it("finds a screen's help from its segments", () => {
    expect(helpScreenFor(["(tabs)"])).toBe("home");
    expect(helpScreenFor(["goals", "[id]"])).toBe("goal");
    expect(helpScreenFor(["welcome"])).toBeNull();
  });
});

describe("help content", () => {
  it("never mentions a salary", () => {
    expect(JSON.stringify(HELP_SCREENS)).not.toMatch(/salary/i);
  });
});
