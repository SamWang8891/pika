import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

type ThemeValue = { dark: boolean; toggle: () => void };

const ThemeContext = createContext<ThemeValue | null>(null);

const OVERRIDE_KEY = 'pika-theme-override';
const DARK_QUERY = '(prefers-color-scheme: dark)';

// Only an explicit toggle counts as an override. v3 wrote `pika-theme` on every page
// load, so a value left there says nothing about what the user actually chose —
// dropping it is what lets system preference win again for existing visitors.
// Storage access throws when the browser blocks site data; the theme then follows the OS.
function readOverride(): string | null {
  try {
    localStorage.removeItem('pika-theme');
    return localStorage.getItem(OVERRIDE_KEY);
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [override, setOverride] = useState<string | null>(readOverride);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_QUERY).matches);

  const dark = override ? override === 'dark' : systemDark;

  useEffect(() => {
    document.documentElement.dataset.theme = document.documentElement.style.colorScheme =
      dark ? 'dark' : 'light';
  }, [dark]);

  // Keep following the OS while the page is open, unless overridden
  useEffect(() => {
    const mq = window.matchMedia(DARK_QUERY);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggle = () => {
    const next = dark ? 'light' : 'dark';
    try {
      localStorage.setItem(OVERRIDE_KEY, next);
    } catch { /* site data is blocked: the choice lasts until reload */ }
    setOverride(next);
  };

  return (
    <ThemeContext.Provider value={{ dark, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext)!;
}
