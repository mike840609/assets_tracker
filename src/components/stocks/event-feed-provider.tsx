"use client";
import { createContext, type ReactNode } from "react";

export const FeedVersion = createContext("");
export function EventFeedProvider({ version, children }: { version: string; children: ReactNode }) {
  return <FeedVersion value={version}>{children}</FeedVersion>;
}
