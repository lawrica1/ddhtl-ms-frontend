import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import api from '../../services/api';
import AuthShell from '../../components/auth/AuthShell';
import AuthButton from '../../components/auth/AuthButton';
import AuthError from '../../components/auth/AuthError';
import PasswordInput from '../../components/auth/PasswordInput';
import StepIndicator from '../../components/auth/StepIndicator';
import SuccessCard from '../../components/auth/SuccessCard';

const STEPS = [
  { label: 'Personal', icon: '👤' },
  { label: 'Account',  icon: '🔐' },
  { label: 'Setup',    icon: '🏛️' },
];

export default function SignupPage() {
  const { t } = useTranslation();
  const [step, setStep]             = useState(0);
  const [serverError, setServerError] = useState('');
  const [success, setSuccess]       = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { preferredLanguage: 'en', institution: 'civil_status' },
    mode: 'onTouched',
  });

  const nextStep = async () => {
    const fields = step === 0
      ? ['fullName', 'email']
      : ['username', 'password', 'confirmPassword'];
    const valid = await trigger(fields);
    if (valid) setStep((s) => s + 1);
  };

  const onSubmit = async (data) => {
    setServerError('');
    try {
      await api.post('/auth/register', {
        fullName: data.fullName,
        username: data.username,
        email: data.email,
        password: data.password,
        preferredLanguage: data.preferredLanguage,
        institution: data.institution,
      });
      setSuccess(true);
    } catch (err) {
      const msg = err.response?.data?.message || '';
      if (err.response?.status === 409 || msg.toLowerCase().includes('already in use')) {
        setServerError(t('auth.usernameTaken'));
      } else if (err.response?.status === 400) {
        setServerError(t('auth.validationError'));
      } else {
        setServerError(t('common.serverError'));
      }
      setStep(1);
    }
  };

  if (success) {
    return (
      <AuthShell cardClass="rounded-2xl shadow-2xl p-8">
        <SuccessCard
          title={t('auth.signupSuccess')}
          message={t('auth.signupPending')}
          linkTo="/login"
          linkLabel={t('auth.backToLogin')}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell cardClass="rounded-2xl shadow-2xl p-8">

        {/* Card header */}
        <div className="text-center mb-5">
          <p className="text-gray-500 text-sm">{t('auth.signupTitle')}</p>
        </div>

        <StepIndicator steps={STEPS} current={step} />

        <form onSubmit={handleSubmit(onSubmit)} noValidate>

          {/* ── Step 0: Personal ── */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className="label">{t('users.fullName')} *</label>
                <input type="text" autoComplete="name" autoFocus
                  {...register('fullName', { required: true, maxLength: 100 })}
                  className={`input-field ${errors.fullName ? 'input-error' : ''}`}
                  placeholder="e.g. Jean-Pierre Mbarga" />
                {errors.fullName && <p className="error-text">{t('common.required')}</p>}
              </div>
              <div>
                <label className="label">{t('users.email')} *</label>
                <input type="email" autoComplete="email"
                  {...register('email', { required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ })}
                  className={`input-field ${errors.email ? 'input-error' : ''}`}
                  placeholder="you@example.com" />
                {errors.email && <p className="error-text">{t('common.invalidEmail')}</p>}
              </div>
              <button type="button" onClick={nextStep}
                className="w-full py-2.5 rounded-lg bg-[#006B3F] text-white text-sm font-semibold hover:bg-[#005730] transition-colors mt-2">
                Continue →
              </button>
            </div>
          )}

          {/* ── Step 1: Account ── */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="label">{t('auth.username')} *</label>
                <input type="text" autoComplete="username" autoFocus
                  {...register('username', { required: true, minLength: 3, maxLength: 30, pattern: /^[a-zA-Z0-9_]+$/ })}
                  className={`input-field ${errors.username ? 'input-error' : ''}`}
                  placeholder="letters, numbers, underscore" />
                {errors.username && <p className="error-text">{t('auth.usernameHint')}</p>}
              </div>
              <div>
                <label className="label">{t('auth.password')} *</label>
                <PasswordInput autoComplete="new-password"
                  {...register('password', { required: true, minLength: 8, pattern: /^(?=.*[A-Za-z])(?=.*\d)/ })}
                  className={errors.password ? 'input-error' : ''}
                  placeholder="Min. 8 chars, letters & numbers" />
                {errors.password && <p className="error-text">{t('auth.passwordHint')}</p>}
              </div>
              <div>
                <label className="label">{t('auth.confirmPassword')} *</label>
                <PasswordInput autoComplete="new-password"
                  {...register('confirmPassword', {
                    required: true,
                    validate: (v) => v === watch('password') || t('auth.passwordMismatch'),
                  })}
                  className={errors.confirmPassword ? 'input-error' : ''}
                  placeholder="Repeat password" />
                {errors.confirmPassword && <p className="error-text">{errors.confirmPassword.message || t('auth.passwordMismatch')}</p>}
              </div>
              <AuthError message={serverError} />
              <div className="flex gap-3 mt-2">
                <button type="button" onClick={() => setStep(0)}
                  className="flex-1 py-2.5 rounded-lg border border-gray-300 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                  ← Back
                </button>
                <button type="button" onClick={nextStep}
                  className="flex-1 py-2.5 rounded-lg bg-[#006B3F] text-white text-sm font-semibold hover:bg-[#005730] transition-colors">
                  Continue →
                </button>
              </div>
            </div>
          )}

          {/* ── Step 2: Setup ── */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="label">{t('auth.institution')} *</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: 'civil_status', icon: '📜', label: 'Civil Status Office' },
                    { value: 'land_tenure',  icon: '🏡', label: 'Land Tenure Office' },
                  ].map(({ value, icon, label }) => (
                    <label key={value}
                      className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 cursor-pointer transition-colors
                        ${watch('institution') === value ? 'border-[#006B3F] bg-[#f0fdf6]' : 'border-gray-200 hover:border-gray-300'}`}>
                      <input type="radio" value={value} {...register('institution', { required: true })} className="sr-only" />
                      <span className="text-2xl">{icon}</span>
                      <span className="text-xs font-medium text-gray-700 text-center">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">{t('auth.preferredLanguage')}</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: 'en', label: '🇬🇧 English' },
                    { value: 'fr', label: '🇫🇷 Français' },
                  ].map(({ value, label }) => (
                    <label key={value}
                      className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-colors
                        ${watch('preferredLanguage') === value ? 'border-[#006B3F] bg-[#f0fdf6]' : 'border-gray-200 hover:border-gray-300'}`}>
                      <input type="radio" value={value} {...register('preferredLanguage')} className="sr-only" />
                      <span className="text-sm font-medium text-gray-700">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 mt-2">
                <button type="button" onClick={() => setStep(1)}
                  className="flex-1 py-2.5 rounded-lg border border-gray-300 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                  ← Back
                </button>
                <AuthButton loading={isSubmitting} loadingText="Creating…">
                  Create Account
                </AuthButton>
              </div>
            </div>
          )}

        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          Already have an account?{' '}
          <Link to="/login" className="text-[#006B3F] font-semibold hover:underline">{t('auth.login')}</Link>
        </p>
    </AuthShell>
  );
}

