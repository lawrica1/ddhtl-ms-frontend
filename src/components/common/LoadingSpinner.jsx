export default function LoadingSpinner({ size = 'md', color = 'green', className = '' }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12' };
  const colors = {
    green: 'border-[#006B3F] border-t-transparent',
    yellow: 'border-[#FCD116] border-t-transparent',
    white: 'border-white border-t-transparent',
  };
  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div
        className={`${sizes[size]} border-2 ${colors[color] ?? colors.green} rounded-full animate-spin`}
      />
    </div>
  );
}
