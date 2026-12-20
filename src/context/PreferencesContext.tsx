import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark';
export type LangCode = 'ar' | 'en';

interface PreferencesContextValue {
  theme: ThemeMode;
  lang: LangCode;
  isDark: boolean;
  isEn: boolean;
  toggleTheme: () => void;
  setLang: (lang: LangCode) => void;
  toggleLang: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const THEME_KEY = 'subul_theme';
const LANG_KEY = 'subul_lang';

function readInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function readInitialLang(): LangCode {
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'ar';
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [lang, setLangState] = useState<LangCode>(readInitialLang);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem(LANG_KEY, lang);
    } catch {
      // Ignore
    }
  }, [lang]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const setLang = (next: LangCode) => {
    setLangState(next);
  };

  const toggleLang = () => {
    setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  };

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        lang,
        isDark: theme === 'dark',
        isEn: lang === 'en',
        toggleTheme,
        setLang,
        toggleLang,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
