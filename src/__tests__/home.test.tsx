import { render, screen } from "@testing-library/react-native";

import Home from "@/app/index";

describe("Home placeholder", () => {
  it("renders the app name", async () => {
    await render(<Home />);
    expect(screen.getByText("WalletTrace")).toBeOnTheScreen();
  });
});
