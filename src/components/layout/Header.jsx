import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../context/LanguageContext';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useNotificationCount } from '../../hooks/useNotificationCount';

export default function Header({ onMenuToggle }) {
  const { t } = useTranslation();
  const { lang, switchLanguage } = useLanguage();
  const { isOnline } = useOfflineQueue({ processOnReconnect: false });
  const { isInstallable, promptInstall, isStandalone } = usePWAInstall();
  const { unreadCount } = useNotificationCount();

  return (
    <header className="bg-white border-b border-gray-200 px-4 md:px-6 py-3 flex items-center gap-3 flex-shrink-0">
      {/* Hamburger menu — mobile only */}
      <button
        onClick={onMenuToggle}
        className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-600"
        aria-label="Open menu"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <div className="flex-1" />
      
      <div
        className="flex items-center gap-1.5 text-xs font-medium"
        title={isOnline ? t('common.pwa.online') : t('common.offline')}
      >
        <span
          className={`w-2 h-2 rounded-full flex-shrink-0 ${
            isOnline ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
          }`}
        />
        <span className={`hidden sm:inline ${isOnline ? 'text-emerald-700' : 'text-amber-700'}`}>
          {isOnline ? t('common.pwa.online') : t('common.pwa.offline')}
        </span>
      </div>

      {isInstallable && !isStandalone && (
        <button
          onClick={promptInstall}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-900 text-white text-xs font-medium hover:bg-primary-800 transition-colors"
          title={t('common.pwa.installDesc')}
        >
          <span aria-hidden="true" className="text-[10px] font-black">
            APP
          </span>
          <span className="hidden sm:inline">{t('common.pwa.install')}</span>
        </button>
      )}

      {/* Notification bell */}
      <Link
        to="/notifications"
        className="relative w-9 h-9 flex items-center justify-center rounded-lg hover:bg-gray-100 transition text-gray-500 hover:text-gray-800"
        title="Notifications"
      >
        🔔
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-0.5">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Link>

      <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
        <button
          onClick={() => switchLanguage('en')}
          className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
            lang === 'en' ? 'bg-white shadow text-primary-900' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          EN
        </button>
        <button
          onClick={() => switchLanguage('fr')}
          className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
            lang === 'fr' ? 'bg-white shadow text-primary-900' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          FR
        </button>
      </div>
    </header>
  );
}
