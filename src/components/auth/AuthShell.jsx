/**
 * Full-page auth shell: Cameroon green background, centered brand mark,
 * white card, and footer text.
 *
 * Props:
 *   children   - card content
 *   cardClass  - extra classes for the white card
 *   shellClass - extra classes for the page wrapper
 */
export default function AuthShell({
  children,
  cardClass = 'rounded-lg shadow-lg p-8',
  shellClass = '',
}) {
  return (
    <div className={`min-h-dvh bg-[#006B3F] flex items-center justify-center px-4 ${shellClass || 'py-8'}`}>
      <div className="w-full max-w-md">

        {/* Brand mark */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-lg bg-[#FCD116] text-[#006B3F] flex items-center justify-center font-black text-lg">
            D
          </div>
          <span className="text-2xl font-black text-white tracking-tight">DDHTL-MS</span>
        </div>

        {/* Card */}
        <div className={`bg-white ${cardClass}`}>
          {children}
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-green-200 mt-5">
          R&eacute;publique du Cameroun &middot; Republic of Cameroon
        </p>

      </div>
    </div>
  );
}
