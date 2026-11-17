"use client";

import { createContext, useContext, type ReactNode } from "react";

const OpsVersionContext = createContext("2.3");

export function OpsVersionProvider({ version, children }: { version: string; children: ReactNode }) {
  return <OpsVersionContext.Provider value={version}>{children}</OpsVersionContext.Provider>;
}

export function useOpsVersion(): string {
  return useContext(OpsVersionContext);
}
