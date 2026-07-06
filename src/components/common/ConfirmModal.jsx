import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function ConfirmModal({ isOpen, title, message, confirmValue, onConfirm, onCancel, danger = true }) {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState('');

  if (!isOpen) return null;

  const isMatch = !confirmValue || inputValue === confirmValue;

  const handleConfirm = () => {
    if (!isMatch) return;
    setInputValue('');
    onConfirm();
  };

  const handleCancel = () => {
    setInputValue('');
    onCancel();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-7">
        <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
        {message && <p className="text-sm text-gray-500 leading-relaxed mb-5">{message}</p>}

        {confirmValue && (
          <div className="mb-5">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={confirmValue}
              className="input-field"
              autoFocus
            />
          </div>
        )}

        <div className="flex gap-3 justify-end pt-1">
          <button
            onClick={handleCancel}
            className="px-5 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-semibold text-sm hover:bg-gray-50 transition"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={handleConfirm}
            disabled={!isMatch}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm text-white transition disabled:opacity-40 disabled:cursor-not-allowed ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#005730] hover:bg-[#006B3F]'}`}
          >
            {t('common.delete')}
          </button>
        </div>
      </div>
    </div>
  );
}
