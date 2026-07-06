/**
 * Primary submit button used on all auth forms.
 *
 * Props:
 *   loading     – show a loading label instead of children
 *   loadingText – text while loading (default "Loading…")
 *   disabled    – additional disabled condition
 *   children    – button label
 */
export default function AuthButton({ loading = false, loadingText = 'Loading…', disabled = false, children, ...rest }) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      className="w-full h-11 rounded-lg bg-[#006B3F] text-white text-sm font-semibold
                 hover:bg-[#005730] focus:outline-none focus:ring-2 focus:ring-[#006B3F]
                 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      {...rest}
    >
      {loading ? loadingText : children}
    </button>
  );
}
