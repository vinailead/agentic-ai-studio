"use client";

import { useMemo, useSyncExternalStore } from "react";
import { loadSessionKeys } from "./engine-client";

// Read session storage after hydration without reflecting keys into server HTML.
const subscribe = () => () => {};
export function useStoredKeys() {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return useMemo(
    () => mounted ? loadSessionKeys() : { providerKeys: {} as Record<string, string>, tavilyApiKey: "" },
    [mounted],
  );
}
