import { Link } from 'react-router-dom';

/**
 * Success confirmation card shown after a form action completes.
 *
 * Props:
 *   title     – headline text
 *   message   – body text
 *   linkTo    – href for the CTA button
 *   linkLabel – label for the CTA button
 */
export default function SuccessCard({ title, message, linkTo, linkLabel }) {
  return (
    <div className="text-center">
      <div className="w-14 h-14 rounded-full bg-[#006B3F] text-white flex items-center justify-center text-2xl mx-auto mb-4">
        ✓
      </div>
      <h2 className="text-xl font-bold text-[#006B3F] mb-2">{title}</h2>
      <p className="text-gray-500 text-sm mb-6">{message}</p>
      <Link
        to={linkTo}
        className="block w-full py-2.5 rounded-lg bg-[#006B3F] text-white text-sm font-semibold
                   text-center hover:bg-[#005730] transition-colors"
      >
        {linkLabel}
      </Link>
    </div>
  );
}
