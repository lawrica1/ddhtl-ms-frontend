import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../services/api';
import toast from 'react-hot-toast';

const Toggle = ({ checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${checked ? 'bg-[#005730]' : 'bg-gray-200'}`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${checked ? 'translate-x-5' : 'translate-x-0'}`}
    />
  </button>
);

const ToggleRow = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
    <div className="flex-1 min-w-0 pr-4">
      <p className="text-sm font-medium text-gray-800">{label}</p>
      {description && <p className="text-xs text-gray-400 mt-0.5">{description}</p>}
    </div>
    <Toggle checked={checked} onChange={onChange} />
  </div>
);

export default function SettingsPage() {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const { lang, switchLanguage } = useLanguage();

  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
  });

  const [notifPrefs, setNotifPrefs] = useState({
    loginAlerts: user?.notificationPrefs?.loginAlerts ?? true,
    landTitleUpdates: user?.notificationPrefs?.landTitleUpdates ?? true,
    systemAlerts: user?.notificationPrefs?.systemAlerts ?? true,
  });

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPw, setShowPw] = useState(false);
  const [showPwForm, setShowPwForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);

  const handleSave = async () => {
    if (!profile.fullName.trim()) return toast.error(t('common.required'));
    setSaving(true);
    try {
      const { data } = await api.put('/auth/me', {
        fullName: profile.fullName,
        email: profile.email,
        notificationPrefs: notifPrefs,
      });
      updateUser({ fullName: data.fullName, email: data.email, notificationPrefs: notifPrefs });
      toast.success(t('settings.saveSuccess'));
    } catch (err) {
      toast.error(err.response?.data?.message || t('settings.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    if (!passwords.currentPassword || !passwords.newPassword) return toast.error(t('settings.allRequired'));
    if (passwords.newPassword !== passwords.confirmPassword) return toast.error(t('settings.passwordMismatch'));
    if (passwords.newPassword.length < 8) return toast.error(t('settings.passwordMin'));
    setPwSaving(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowPwForm(false);
      toast.success(t('settings.passwordChanged'));
    } catch (err) {
      toast.error(err.response?.data?.message || t('settings.passwordError'));
    } finally {
      setPwSaving(false);
    }
  };

  const handleLanguageChange = async (newLang) => {
    switchLanguage(newLang);
    updateUser({ preferredLanguage: newLang });
    try { await api.put('/auth/me', { preferredLanguage: newLang }); } catch { /* silent */ }
  };

  const initials = user?.fullName
    ? user.fullName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  const roleLabel = { admin: 'Administrator', clerk: 'Clerk', archivist: 'Archivist' }[user?.role] || user?.role;
  const institutionLabel = {
    both: 'System Administration',
    land_tenure: 'Regional Land Tenure Office',
    civil_status: 'Civil Status Office',
  }[user?.institution] || user?.institution;

  return (
    <div className="space-y-4">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-gray-900">{t('settings.title')}</h2>
          <p className="text-sm text-gray-500 mt-0.5">{t('settings.subtitle')}</p>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn-primary">
          {saving ? t('settings.saving') : t('settings.saveChanges')}
        </button>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">

        {/* LEFT — Profile */}
        <div className="card space-y-5">
          <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide border-b border-gray-100 pb-3">
            {t('settings.profileSettings')}
          </h3>

          {/* Avatar */}
          <div className="flex flex-col items-center gap-2 py-2">
            <div className="w-20 h-20 rounded-full bg-[#005730] flex items-center justify-center text-white text-3xl font-bold">
              {initials}
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-gray-800">{user?.fullName}</p>
              <p className="text-xs text-gray-400">@{user?.username}</p>
              <div className="flex flex-wrap justify-center gap-1.5 mt-1.5">
                <span className="badge badge-green">{roleLabel}</span>
                <span className="badge badge-blue">{institutionLabel}</span>
              </div>
            </div>
          </div>

          {/* Fields */}
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('settings.fullName')}</label>
              <input
                type="text"
                value={profile.fullName}
                onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}
                className="input-field"
                placeholder={t('settings.fullName')}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('settings.emailAddress')}</label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                className="input-field"
                placeholder="your@email.com"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('settings.username')}</label>
              <input
                type="text"
                value={user?.username || ''}
                disabled
                className="input-field bg-gray-50 text-gray-400 cursor-not-allowed"
              />
              <p className="text-xs text-gray-400">{t('settings.usernameHint')}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('settings.role')}</label>
              <input
                type="text"
                value={roleLabel}
                disabled
                className="input-field bg-gray-50 text-gray-400 cursor-not-allowed"
              />
            </div>
          </div>

          {/* Language */}
          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <div>
              <p className="text-sm font-medium text-gray-800">{t('settings.displayLanguage')}</p>
              <p className="text-xs text-gray-400 mt-0.5">{t('settings.interfaceLanguage')}</p>
            </div>
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => handleLanguageChange('en')}
                className={`px-3 py-1 rounded-md text-sm font-semibold transition-colors ${lang === 'en' ? 'bg-white shadow text-[#005730]' : 'text-gray-500 hover:text-gray-700'}`}
              >
                EN
              </button>
              <button
                onClick={() => handleLanguageChange('fr')}
                className={`px-3 py-1 rounded-md text-sm font-semibold transition-colors ${lang === 'fr' ? 'bg-white shadow text-[#005730]' : 'text-gray-500 hover:text-gray-700'}`}
              >
                FR
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT — Notifications + Security */}
        <div className="space-y-6">

          {/* Notification Settings */}
          <div className="card space-y-1">
            <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide border-b border-gray-100 pb-3 mb-2">
              {t('settings.notificationSettings')}
            </h3>
            <ToggleRow
              label={t('settings.loginAlerts')}
              description={t('settings.loginAlertsDesc')}
              checked={notifPrefs.loginAlerts}
              onChange={(v) => setNotifPrefs((p) => ({ ...p, loginAlerts: v }))}
            />
            <ToggleRow
              label={t('settings.landTitleUpdates')}
              description={t('settings.landTitleUpdatesDesc')}
              checked={notifPrefs.landTitleUpdates}
              onChange={(v) => setNotifPrefs((p) => ({ ...p, landTitleUpdates: v }))}
            />
            <ToggleRow
              label={t('settings.systemAlerts')}
              description={t('settings.systemAlertsDesc')}
              checked={notifPrefs.systemAlerts}
              onChange={(v) => setNotifPrefs((p) => ({ ...p, systemAlerts: v }))}
            />
          </div>

          {/* Account & Security */}
          <div className="card space-y-3">
            <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide border-b border-gray-100 pb-3">
              {t('settings.accountSecurity')}
            </h3>

            {!showPwForm ? (
              <div className="flex items-center justify-between py-1">
                <div>
                  <p className="text-sm font-medium text-gray-800">{t('settings.password')}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{t('settings.lastChanged')}</p>
                </div>
                <button
                  onClick={() => setShowPwForm(true)}
                  className="btn-secondary text-xs flex items-center gap-1.5"
                >
                  🔑 {t('settings.changePassword')}
                </button>
              </div>
            ) : (
              <form onSubmit={handlePasswordSave} className="space-y-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('settings.currentPassword')}</label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={passwords.currentPassword}
                      onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                      className="input-field pr-10"
                      placeholder={t('settings.currentPassword')}
                      autoComplete="current-password"
                    />
                    <button type="button" onClick={() => setShowPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs">
                      {showPw ? t('common.no') : t('common.yes')}
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('settings.newPassword')}</label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={passwords.newPassword}
                    onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                    className="input-field"
                    placeholder={t('settings.passwordMin')}
                    autoComplete="new-password"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('settings.confirmPassword')}</label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={passwords.confirmPassword}
                    onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
                    className={`input-field ${passwords.confirmPassword && passwords.confirmPassword !== passwords.newPassword ? 'border-red-400' : ''}`}
                    placeholder={t('settings.confirmPassword')}
                    autoComplete="new-password"
                  />
                  {passwords.confirmPassword && passwords.confirmPassword !== passwords.newPassword && (
                    <p className="text-xs text-red-500">{t('settings.passwordMismatch')}</p>
                  )}
                </div>
                <div className="flex gap-2 pt-1">
                  <button type="submit" disabled={pwSaving} className="btn-primary flex-1">
                    {pwSaving ? t('settings.changing') : t('settings.updatePassword')}
                  </button>
                  <button type="button" onClick={() => { setShowPwForm(false); setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' }); }}
                    className="btn-secondary flex-1">
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            )}

            <div className="border-t border-gray-50 pt-3 space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-gray-500">{t('settings.accountStatus')}</span>
                <span className="badge badge-green">{t('settings.active')}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">{t('settings.institution')}</span>
                <span className="font-medium text-gray-700 text-xs">{institutionLabel}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
