import { createContext, useContext, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n/index.js';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(localStorage.getItem('ddhtlms_lang') || 'en');

  const switchLanguage = useCallback((newLang) => {
    if (newLang !== 'en' && newLang !== 'fr') return;
    i18n.changeLanguage(newLang);
    localStorage.setItem('ddhtlms_lang', newLang);
    setLang(newLang);
  }, []);

  return (
    <LanguageContext.Provider value={{ lang, switchLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
