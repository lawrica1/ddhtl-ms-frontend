import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import AuthError from '../../components/auth/AuthError';
import PasswordInput from '../../components/auth/PasswordInput';

export default function LoginPage() {
  const { t } = useTranslation();
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [form, setForm]   = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const toggleLang = () => {
    const next = i18n.language === 'en' ? 'fr' : 'en';
    i18n.changeLanguage(next);
  };

  const { i18n } = useTranslation();

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const result = await login(form.username, form.password);
    if (result.success) {
      navigate(from, { replace: true });
    } else if (result.status === 423) {
      setError(t('auth.accountLocked'));
    } else if (result.status === 403) {
      setError(t('auth.accountPending'));
    } else if (result.status >= 500) {
      setError(result.message || t('common.serverError'));
    } else {
      setError(t('auth.invalidCredentials'));
    }
  };

  return (
    <div className="h-dvh flex overflow-hidden">

      {/* ── Left panel ── */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#005730] flex-col justify-between p-10 relative overflow-hidden">
        {/* Background circles */}
        <div className="absolute top-[-80px] left-[-80px] w-72 h-72 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute bottom-[-60px] right-[-60px] w-96 h-96 rounded-full bg-[#FCD116]/10 pointer-events-none" />

        {/* Logo */}
        <div className="flex items-center gap-3 z-10">
          <div className="h-10 w-10 rounded-lg bg-[#FCD116] text-[#005730] flex items-center justify-center font-black text-lg select-none">
            D
          </div>
          <span className="text-2xl font-black text-white tracking-tight">DDHTL-MS</span>
        </div>

        {/* Floating stat cards */}
        <style>{`
          @keyframes float1 {
            0%, 100% { transform: translateY(0px) rotate(-1deg); }
            50%       { transform: translateY(-14px) rotate(1deg); }
          }
          @keyframes float2 {
            0%, 100% { transform: translateY(0px) rotate(1deg); }
            50%       { transform: translateY(-18px) rotate(-1deg); }
          }
          @keyframes float3 {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            50%       { transform: translateY(-10px) rotate(1.5deg); }
          }
          .card-float-1 { animation: float1 5s ease-in-out infinite; }
          .card-float-2 { animation: float2 6.5s ease-in-out infinite 1s; }
          .card-float-3 { animation: float3 4.5s ease-in-out infinite 2s; }
        `}</style>

        <div className="flex flex-col gap-4 z-10">
          {/* Card 1 */}
          <div className="card-float-1 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-5 w-64 shadow-xl">
            <p className="text-green-200 text-xs font-semibold uppercase tracking-wide mb-1">Land Titles Registered</p>
            <p className="text-white text-4xl font-black">6,482</p>
            <p className="text-green-300 text-xs mt-1">across all departments</p>
          </div>

          {/* Card 2 — offset right */}
          <div className="card-float-2 bg-[#FCD116]/15 backdrop-blur-sm border border-[#FCD116]/30 rounded-2xl p-5 w-64 self-end shadow-xl">
            <p className="text-yellow-200 text-xs font-semibold uppercase tracking-wide mb-1">Pending Validations</p>
            <p className="text-white text-4xl font-black">134</p>
            <p className="text-yellow-300 text-xs mt-1">awaiting review</p>
          </div>

          {/* Card 3 */}
          <div className="card-float-3 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-5 w-64 shadow-xl">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <p className="text-green-200 text-xs font-semibold uppercase tracking-wide">System Status</p>
            </div>
            <div className="space-y-1.5">
              {['Certificate Generation', 'HTR Processing', 'Secure Storage'].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <span className="text-[#FCD116] text-xs">✓</span>
                  <span className="text-white/80 text-xs">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tagline */}
        <div className="z-10">
          <h2 className="text-3xl font-black text-white leading-tight">
            Manage land titles,<br />
            <span className="text-[#FCD116]">with precision.</span>
          </h2>
          <p className="text-green-300 text-sm mt-2">
            Digital land tenure management for the Republic of Cameroon.
          </p>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 bg-white flex flex-col items-center justify-center px-8 py-10">
        {/* Mobile logo */}
        <div className="flex lg:hidden items-center gap-3 mb-8">
          <div className="h-10 w-10 rounded-lg bg-[#FCD116] text-[#005730] flex items-center justify-center font-black text-lg">
            D
          </div>
          <span className="text-2xl font-black text-[#005730] tracking-tight">DDHTL-MS</span>
        </div>

        <div className="w-full max-w-sm">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-black text-gray-900">Welcome back</h1>
            <p className="text-gray-500 text-sm mt-1">Sign in to your DDHTL-MS workspace.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Username */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1.5">
                {t('auth.username')}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">👤</span>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={form.username}
                  onChange={handleChange}
                  className={`w-full pl-9 pr-4 py-3 border rounded-xl text-sm outline-none transition focus:border-[#005730] focus:ring-2 focus:ring-[#005730]/20 ${error ? 'border-red-400' : 'border-gray-200'} bg-gray-50`}
                  placeholder="Enter your username"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                  {t('auth.password')}
                </label>
                <Link to="/forgot-password" className="text-xs text-[#005730] font-semibold hover:underline">
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                required
                value={form.password}
                onChange={handleChange}
                className={`py-3 rounded-xl border bg-gray-50 focus:border-[#005730] focus:ring-2 focus:ring-[#005730]/20 ${error ? 'border-red-400' : 'border-gray-200'}`}
                placeholder="Enter your password"
              />
            </div>

            <AuthError message={error} />

            <button
              type="submit"
              disabled={loading || !form.username || !form.password}
              className="w-full py-3 rounded-xl bg-[#005730] text-white font-bold text-sm hover:bg-[#006B3F] transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? t('auth.loggingIn') : t('auth.loginButton')}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            {t('auth.noAccount')}{' '}
            <Link to="/signup" className="text-[#005730] font-semibold hover:underline">
              {t('auth.signupLink')}
            </Link>
          </p>

          <p className="text-center text-xs text-gray-400 mt-8">
            © 2026 République du Cameroun. All rights reserved.
          </p>

          {/* Network status + Language selector */}
          <div className="flex items-center justify-center gap-4 mt-4">
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'} animate-pulse`} />
              <span className="text-xs text-gray-400">{isOnline ? 'Online' : 'Offline'}</span>
            </div>
            <button onClick={toggleLang} className="text-xs text-[#005730] font-semibold hover:underline">
              {i18n.language === 'en' ? '🇫🇷 Français' : '🇬🇧 English'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
