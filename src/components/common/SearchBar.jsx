import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Reusable search bar with optional filter toggle slot.
 *
 * Props:
 *  - value: string
 *  - onChange: (value: string) => void
 *  - onSearch: () => void (called on Enter or button click)
 *  - placeholder: string (optional override)
 */
export default function SearchBar({ value, onChange, onSearch, placeholder }) {
  const { t } = useTranslation();

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') onSearch?.();
  };

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || t('common.searchPlaceholder')}
          className="input-field pl-9"
        />
      </div>
      <button onClick={onSearch} className="btn-primary px-5">
        {t('common.search')}
      </button>
    </div>
  );
}
