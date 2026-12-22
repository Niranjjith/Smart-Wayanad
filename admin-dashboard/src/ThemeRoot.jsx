import { useCallback, useEffect, useMemo, useState } from "react";
import { createTheme, CssBaseline, ThemeProvider } from "@mui/material";
import App from "./App.jsx";
import ThemeContext from "./context/ThemeContext.jsx";

export default function ThemeRoot() {
  const [mode, setModeState] = useState(() => {
    const stored = localStorage.getItem("cortex-theme");
    return ["light", "dark", "system"].includes(stored) ? stored : "light";
  });
  const [systemDark, setSystemDark] = useState(
    () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const dark = mode === "dark" || (mode === "system" && systemDark);
  const setMode = useCallback((nextMode) => {
    if (!["light", "dark", "system"].includes(nextMode)) return;
    setModeState(nextMode);
    localStorage.setItem("cortex-theme", nextMode);
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return undefined;
    const updateSystemTheme = (event) => setSystemDark(event.matches);
    media.addEventListener?.("change", updateSystemTheme);
    return () => media.removeEventListener?.("change", updateSystemTheme);
  }, []);

  const theme = createTheme({
    palette: {
      mode: dark ? "dark" : "light",
      primary: { main: dark ? "#34d399" : "#08785c" },
      background: {
        default: dark ? "#0b1512" : "#f4f7f6",
        paper: dark ? "#14231e" : "#ffffff",
      },
    },
    shape: { borderRadius: 12 },
    typography: { fontFamily: "Inter, system-ui, sans-serif" },
  });
  const toggleTheme = useCallback(() => setMode(dark ? "light" : "dark"), [dark, setMode]);
  const themeContext = useMemo(() => ({ dark, mode, setMode, toggleTheme }), [dark, mode, setMode, toggleTheme]);

  return (
    <ThemeContext.Provider value={themeContext}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <App />
      </ThemeProvider>
    </ThemeContext.Provider>
  );
}
