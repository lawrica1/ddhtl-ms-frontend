import { forwardRef, useState } from 'react';
import EyeIcon from './EyeIcon';

/**
 * Password input with a built-in show/hide toggle button.
 * Accepts a forwarded ref so it works with react-hook-form's `register`.
 *
 * Usage:
 *   <PasswordInput {...register('password')} placeholder="Enter password" />
 */
const PasswordInput = forwardRef(function PasswordInput({ className = '', ...props }, ref) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        ref={ref}
        className={`input-field pr-10 ${className}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
        tabIndex={-1}
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        <EyeIcon open={show} />
      </button>
    </div>
  );
});

export default PasswordInput;
