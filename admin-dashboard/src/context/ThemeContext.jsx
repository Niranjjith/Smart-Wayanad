import { createContext } from "react";

const ThemeContext = createContext({
  dark: false,
  mode: "light",
  setMode: () => {},
  toggleTheme: () => {},
});

export default ThemeContext;
