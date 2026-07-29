import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useNotificationCount } from '../../hooks/useNotificationCount';
import toast from 'react-hot-toast';

const NavItem = ({ to, label, icon, badge, forceActive = false, end = false }) => (
  <NavLink
    to={to}
    end={end}
    className={({ isActive }) =>
      `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors touch-target
       ${(isActive || forceActive) ? 'bg-[#FCD116] text-[#005730] font-semibold' : 'text-green-100 hover:bg-white/10 hover:text-white'}`
    }
  >
    <span className="text-lg">{icon}</span>
    <span className="flex-1">{label}</span>
    {badge > 0 && (
      <span className="bg-orange-500 text-white text-xs font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1">
        {badge}
      </span>
    )}
  </NavLink>
);

export default function Sidebar({ queueCount = 0, onClose }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { unreadCount } = useNotificationCount();
  const onTemplatePage = location.pathname.endsWith('/template') || location.pathname === '/land-titles/new';

  const handleLogout = async () => {
    await logout();
    toast.success(t('auth.logout'));
    navigate('/login');
  };

  const handleNavClick = () => {
    // Close sidebar on mobile after navigation
    if (onClose) onClose();
  };

  const isAdmin = user?.role === 'admin';
  const isAdminOrVerifier = ['admin', 'verifier'].includes(user?.role);
  const isAdminOrFieldAgent = ['admin', 'field_agent'].includes(user?.role);

  // Single-institution deployment — every account belongs to the Land Tenure registry.
  const isLandTenure = true;
  const institutionLabel = isAdmin ? 'System Administration' : 'Regional Land Tenure Office';

  return (
    <aside className="w-64 flex-shrink-0 bg-[#006B3F] flex flex-col h-full">
      <div className="px-4 py-5 border-b border-white/10 flex items-center justify-between">
        <div>
          <h1 className="text-white font-bold text-lg leading-tight">DDHTL-MS</h1>
          <p className="text-blue-200 text-xs mt-0.5">{institutionLabel}</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="md:hidden w-8 h-8 flex items-center justify-center rounded-lg text-white/70 hover:text-white hover:bg-white/10"
            aria-label="Close menu"
          >
            ✕
          </button>
        )}
      </div>

      <nav className="overflow-y-auto px-3 py-4 space-y-1" onClick={handleNavClick}>
        <NavItem to="/dashboard" label={t('nav.dashboard')} icon="🏠" />

        {isLandTenure && (
          <NavItem to="/land-titles" label={t('nav.landTitles')} icon="🏡" end />
        )}

        {isLandTenure && isAdminOrVerifier && (
          <NavItem to="/land-titles/new" label={t('nav.generator')} icon="📄" forceActive={onTemplatePage} />
        )}

        {isLandTenure && isAdminOrVerifier && (
          <NavItem to="/survey-tasks" label={t('nav.surveyTasks')} icon="📐" />
        )}

        {isAdminOrFieldAgent && (
          <NavItem
            to="/htr/upload"
            label={t('nav.htrUpload')}
            icon="📷"
            badge={queueCount}
          />
        )}

        {isLandTenure && (
          <NavItem to="/submission-book" label="Submission Book" icon="📖" />
        )}

        {isAdmin && isLandTenure && (
          <NavItem to="/court-freeze" label="Court Freeze" icon="🔒" />
        )}

        {isAdmin && (
          <>
            <NavItem to="/reports" label="Reports" icon="📊" />
            <NavItem to="/audit" label={t('nav.auditLog')} icon="📋" />
            <NavItem to="/users" label={t('nav.users')} icon="👥" />
          </>
        )}

        <NavItem to="/notifications" label={t('nav.notifications')} icon="🔔" badge={unreadCount} />
        <NavItem to="/settings" label={t('nav.settings')} icon="⚙️" />
      </nav>

      <div className="flex-1" />

      <div className="px-3 py-4 border-t border-white/10">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-full bg-[#FCD116] flex items-center justify-center text-[#005730] text-sm font-bold flex-shrink-0">
            {user?.fullName?.[0]?.toUpperCase() || '?'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-sm font-medium truncate">{user?.fullName}</p>
            <p className="text-blue-300 text-xs capitalize">{user?.role}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full text-left px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors touch-target"
        >
          ← {t('nav.logout')}
        </button>
      </div>
    </aside>
  );
}
