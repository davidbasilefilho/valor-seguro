import { createStore } from "@tanstack/react-store";

export type Theme = "system" | "light" | "dark";
const KEY = "vs:tema";

const read = (): Theme => {
  const value = globalThis.localStorage?.getItem(KEY);
  return value === "light" || value === "dark" ? value : "system";
};

export const themeStore = createStore<Theme>(typeof document === "undefined" ? "system" : read());

const prefersDark = () => matchMedia("(prefers-color-scheme: dark)");

/** A mesma regra de `public/boot.js`, que a aplica antes da primeira pintura. */
function apply() {
  const dark = themeStore.state === "dark" || (themeStore.state === "system" && prefersDark().matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function setTheme(theme: Theme) {
  if (theme === "system") localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, theme);
  themeStore.setState(() => theme);
  apply();
}

if (typeof document !== "undefined") prefersDark().addEventListener("change", apply);
