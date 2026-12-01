import { menuShadow } from "./hard-shadow";

describe("menuShadow", () => {
  it("drops a soft hard shadow straight down in light", () => {
    expect(menuShadow("light")).toBe("0px 6px 0px rgba(17,18,20,0.22)");
  });

  it("keeps the bold offset shadow in dark", () => {
    expect(menuShadow("dark")).toBe("4px 4px 0px #FFD23F");
  });
});
