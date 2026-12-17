"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  startTransition,
} from "react";
import { CLIENT_STORAGE_KEYS, readClientStorage, writeClientStorage } from "@/lib/client-storage";

export type ColorSchema = "emerald" | "anthropic" | "ocean" | "violet" | "amber" | "rose";

const VALID_SCHEMAS: ColorSchema[] = ["emerald", "anthropic", "ocean", "violet", "amber", "rose"];

interface ColorSchemaContextType {
  colorSchema: ColorSchema;
  isReady: boolean;
  setColorSchema: (schema: ColorSchema) => void;
}

const ColorSchemaContext = createContext<ColorSchemaContextType>({
  colorSchema: "emerald",
  isReady: false,
  setColorSchema: () => {},
});

const STORAGE_KEY = CLIENT_STORAGE_KEYS.colorSchema;

function applySchema(schema: ColorSchema) {
  if (schema === "emerald") {
    delete document.documentElement.dataset.colorSchema;
  } else {
    document.documentElement.dataset.colorSchema = schema;
  }
}

export function ColorSchemaProvider({ children }: { children: React.ReactNode }) {
  const [colorSchema, setColorSchemaState] = useState<ColorSchema>("emerald");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const schema = readClientStorage(localStorage, STORAGE_KEY, VALID_SCHEMAS) ?? "emerald";
    applySchema(schema);
    startTransition(() => {
      setMounted(true);
      setColorSchemaState(schema);
    });
  }, []);

  const setColorSchema = useCallback((next: ColorSchema) => {
    writeClientStorage(localStorage, STORAGE_KEY, next);
    applySchema(next);
    startTransition(() => setColorSchemaState(next));
  }, []);

  const value = useMemo(
    () => ({ colorSchema: mounted ? colorSchema : "emerald", isReady: mounted, setColorSchema }),
    [mounted, colorSchema, setColorSchema],
  );

  return <ColorSchemaContext.Provider value={value}>{children}</ColorSchemaContext.Provider>;
}

export function useColorSchema() {
  return useContext(ColorSchemaContext);
}
