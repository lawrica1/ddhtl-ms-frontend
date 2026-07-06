/**
 * Step progress indicator for multi-step forms.
 *
 * Props:
 *   steps   – array of { label, icon } objects
 *   current – index of the active step (0-based)
 */
export default function StepIndicator({ steps, current }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-6">
      {steps.map((step, i) => {
        const done   = i < current;
        const active = i === current;
        return (
          <div key={i} className="flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors
                ${active ? 'bg-[#006B3F] text-white'
                  : done  ? 'bg-[#FCD116] text-[#005730]'
                           : 'bg-gray-100 text-gray-400'}`}
            >
              <span>{step.icon}</span>
              <span>{step.label}</span>
            </div>
            {i < steps.length - 1 && (
              <div className={`w-6 h-0.5 ${done ? 'bg-[#FCD116]' : 'bg-gray-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
