/**
 * Error alert box for auth forms.
 *
 * Props:
 *   message – error string; renders nothing if falsy
 */
export default function AuthError({ message }) {
  if (!message) return null;
  return (
    <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
      {message}
    </p>
  );
}
