import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import AuthShell from '../../components/auth/AuthShell';
import AuthButton from '../../components/auth/AuthButton';
import AuthError from '../../components/auth/AuthError';
import PasswordInput from '../../components/auth/PasswordInput';
import SuccessCard from '../../components/auth/SuccessCard';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [done, setDone]         = useState(false);

  const valid =
    password.length >= 8 &&
    /(?=.*[A-Za-z])(?=.*\d)/.test(password) &&
    password === confirm;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword: password });
      setDone(true);
    } catch (err) {
      const msg = err.response?.data?.message || '';
      if (err.response?.status === 400 || msg.toLowerCase().includes('invalid') || msg.toLowerCase().includes('expired')) {
        setError('This reset link is invalid or has expired. Please request a new one.');
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // No token in URL — show an informative card instead of a broken form
  if (!token) {
    return (
      <AuthShell>
        <div className="text-center">
          <div className="text-4xl mb-4">⚠️</div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Invalid Reset Link</h2>
          <p className="text-gray-500 text-sm mb-6">
            No reset token found. Please request a new password reset.
          </p>
          <Link to="/forgot-password"
            className="block w-full py-2.5 rounded-lg bg-[#006B3F] text-white text-sm font-semibold text-center hover:bg-[#005730] transition-colors">
            Request Reset Link
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      {done ? (
        <SuccessCard
          title="Password Reset!"
          message="Your password has been updated successfully. You can now sign in with your new password."
          linkTo="/login"
          linkLabel="Go to Login"
        />
      ) : (
        <>
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[#006B3F]">Set New Password</h2>
            <p className="text-gray-500 text-sm mt-1">Choose a strong password for your account.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="password" className="label">New Password</label>
              <PasswordInput
                id="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                className="h-11"
                placeholder="Min. 8 chars, letters & numbers"
              />
              {password && password.length < 8 && (
                <p className="error-text">At least 8 characters required</p>
              )}
            </div>

            <div>
              <label htmlFor="confirm" className="label">Confirm Password</label>
              <PasswordInput
                id="confirm"
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(e) => { setConfirm(e.target.value); setError(''); }}
                className={`h-11 ${confirm && confirm !== password ? 'input-error' : ''}`}
                placeholder="Repeat new password"
              />
              {confirm && confirm !== password && (
                <p className="error-text">Passwords do not match</p>
              )}
            </div>

            <AuthError message={error} />

            <AuthButton loading={loading} loadingText="Saving…" disabled={!valid}>
              Reset Password
            </AuthButton>
          </form>

          <p className="text-center text-sm text-gray-500 mt-5">
            <Link to="/forgot-password" className="text-[#006B3F] font-semibold hover:underline">
              Request a new link
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}

