import { createContext, useContext } from "react";

import type { SheetState } from "@/types";

export const SheetStateContext = createContext<SheetState | null>(null);

/** The state of the `Sheet` around the caller; null outside one. */
export function useSheetState(): SheetState | null {
  return useContext(SheetStateContext);
}
