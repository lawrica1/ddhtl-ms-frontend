import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import AuthShell from '../../components/auth/AuthShell';
import AuthButton from '../../components/auth/AuthButton';
import AuthError from '../../components/auth/AuthError';
import SuccessCard from '../../components/auth/SuccessCard';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail]     = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent]       = useState(false);
  const [error, setError]     = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
    } catch {
      // Intentionally silent — always show success to prevent email enumeration
    } finally {
      setLoading(false);
      setSent(true);
    }
  };

  return (
    <AuthShell>
      {sent ? (
        <SuccessCard
          title="Check your email"
          message="If an account with that email exists, a password reset link has been sent. Check your inbox (and spam folder)."
          linkTo="/login"
          linkLabel="Back to Login"
        />
      ) : (
        <>
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[#006B3F]">Forgot Password</h2>
            <p className="text-gray-500 text-sm mt-1">
              Enter your account email and we'll send you a reset link.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="label">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                className={`input-field h-11 ${error ? 'input-error' : ''}`}
                placeholder="you@example.com"
              />
              <AuthError message={error} />
            </div>

            <AuthButton loading={loading} loadingText="Sending…" disabled={!email}>
              Send Reset Link
            </AuthButton>
          </form>

          <p className="text-center text-sm text-gray-500 mt-5">
            Remember your password?{' '}
            <Link to="/login" className="text-[#006B3F] font-semibold hover:underline">Sign in</Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}

