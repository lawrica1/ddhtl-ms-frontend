import { useState, useEffect } from 'react';

export default function PageLoader({ message = 'Loading...' }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShow(true), 150);
    return () => clearTimeout(timer);
  }, []);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#006B3F] via-white to-[#FCD116]">
      <div className="relative flex flex-col items-center gap-6 p-8 rounded-2xl bg-white/80 backdrop-blur-md shadow-xl">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-[#006B3F] border-t-transparent animate-spin" />
          <div className="absolute inset-2 rounded-full border-4 border-[#FCD116] border-b-transparent animate-spin" style={{ animationDirection: 'reverse', animationDuration: '0.8s' }} />
          <div className="absolute inset-4 rounded-full border-4 border-[#CE1126] border-l-transparent animate-spin" style={{ animationDuration: '1.2s' }} />
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold text-[#006B3F] tracking-wide">{message}</p>
          <div className="mt-3 flex gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#006B3F] animate-bounce" style={{ animationDelay: '0s' }} />
            <span className="w-2 h-2 rounded-full bg-[#FCD116] animate-bounce" style={{ animationDelay: '0.15s' }} />
            <span className="w-2 h-2 rounded-full bg-[#CE1126] animate-bounce" style={{ animationDelay: '0.3s' }} />
          </div>
        </div>
      </div>
    </div>
  );
}
