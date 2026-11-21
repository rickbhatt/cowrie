// Tests read final values (amounts, labels), so JS-driven motion (count-ups, donut sweep)
// runs as if the system "reduce motion" setting were on. A test can switch it back with
// `jest.mocked(useReduceMotion).mockReturnValue(false)`.
jest.mock("./src/lib/motion", () => ({
  ...jest.requireActual("./src/lib/motion"),
  useReduceMotion: jest.fn(() => true),
}));
