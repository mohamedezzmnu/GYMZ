import { createContext, useContext, useState, useEffect } from 'react';
import { translations } from '../translations';

const LangContext = createContext();

export function LangProvider({ children }) {
  const [lang, setLang] = useState('ar');

  // اللغة المختارة بتفضل محفوظة بين الزيارات
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('gymez:lang');
      if (saved === 'ar' || saved === 'en') setLang(saved);
    } catch (e) {}
  }, []);


  const t = translations[lang];
  const toggleLang = () => setLang((l) => {
    const next = l === 'ar' ? 'en' : 'ar';
    try { window.localStorage.setItem('gymez:lang', next); } catch (e) {}
    return next;
  });
  const isRTL = lang === 'ar';

  // Dark-only — the brutalist orange/black aesthetic doesn't support light mode.
  // Every page uses hardcoded dark inline styles; forcing light breaks the UI.
  const theme = 'dark';

  return (
    <LangContext.Provider value={{ lang, t, toggleLang, isRTL, theme }}>
      <div dir={isRTL ? 'rtl' : 'ltr'} data-theme="dark">
        {children}
      </div>
    </LangContext.Provider>
  );
}

export const useLang = () => useContext(LangContext);
