import { act, renderHook } from "@testing-library/react-native";

import { getCycleIncomes, useCycleIncomes } from "./cycle-incomes";
import { ensureCycles, listCycles } from "./cycles";
import { addIncome, deleteIncome, updateIncome } from "./incomes";
import { setupData } from "./test-utils";

const TODAY = "2026-11-16";

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  ensureCycles("2026-10-01");
  ensureCycles(TODAY);
  return data;
}

const earn = (amountPaise: number, date: string, note?: string) =>
  addIncome({ amountPaise, date, note });

describe("getCycleIncomes", () => {
  it("lists the current cycle's incomes oldest first, with their total", async () => {
    await setup();
    earn(100, "2026-10-24"); // previous cycle
    earn(4_000_000, "2026-10-25", "Salary");
    earn(450_000, "2026-11-02", "Freelance");
    earn(150_000, "2026-11-09");
    earn(999, "2026-11-25"); // next cycle

    const result = getCycleIncomes(null, TODAY)!;
    expect(result.cycle.startDate).toBe("2026-10-25");
    expect(result.incomes.map((i) => i.amountPaise)).toEqual([
      4_000_000, 450_000, 150_000,
    ]);
    expect(result.totalPaise).toBe(4_600_000);
  });

  it("lists a picked cycle, and falls back to the current one for an unknown id", async () => {
    await setup();
    earn(100, "2026-10-24");
    const previous = listCycles().find((c) => c.startDate === "2026-09-25")!;

    expect(getCycleIncomes(previous.id, TODAY)!.totalPaise).toBe(100);
    expect(getCycleIncomes("missing", TODAY)!.cycle.startDate).toBe(
      "2026-10-25",
    );
  });

  it("is empty with a zero total when the cycle has no income", async () => {
    await setup();
    expect(getCycleIncomes(null, TODAY)).toMatchObject({
      incomes: [],
      totalPaise: 0,
    });
  });
});

describe("useCycleIncomes", () => {
  it("updates when incomes are added, edited and deleted", async () => {
    await setup();
    const { result } = await renderHook(() => useCycleIncomes(null, TODAY));
    expect(result.current!.incomes).toHaveLength(0);

    let id = "";
    await act(async () => {
      id = earn(200, "2026-11-01");
    });
    expect(result.current!.totalPaise).toBe(200);

    await act(async () => updateIncome(id, { amountPaise: 300 }));
    expect(result.current!.totalPaise).toBe(300);

    // Moved into the previous cycle: gone from this one.
    await act(async () => updateIncome(id, { date: "2026-10-20" }));
    expect(result.current!.incomes).toHaveLength(0);

    await act(async () => updateIncome(id, { date: "2026-11-01" }));
    await act(async () => deleteIncome(id));
    expect(result.current!.incomes).toHaveLength(0);
  });
});
