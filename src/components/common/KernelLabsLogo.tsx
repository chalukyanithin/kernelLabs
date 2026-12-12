export function KernelLabsLogo({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" className="fill-[#080909]" />
      <rect x="1" y="1" width="30" height="30" rx="5" className="stroke-[#262C28]" strokeWidth="1" />
      <path
        d="M16 5.5L25.5 10.75V21.25L16 26.5L6.5 21.25V10.75L16 5.5Z"
        className="stroke-[#323A35]"
        strokeWidth="1.25"
      />
      <path
        d="M16 9.5L22 12.8V19.2L16 22.5L10 19.2V12.8L16 9.5Z"
        className="stroke-[#22C55E]"
        strokeWidth="1.5"
      />
      <path
        d="M16 13L18.8 14.55V17.45L16 19L13.2 17.45V14.55L16 13Z"
        className="fill-[#22C55E]/25 stroke-[#4ADE80]"
        strokeWidth="1.2"
      />
      <path
        d="M16 5.5V9.5M16 22.5V26.5M6.5 10.75L10 12.8M22 19.2L25.5 21.25M25.5 10.75L22 12.8M10 19.2L6.5 21.25"
        className="stroke-[#22C55E]/60"
        strokeWidth="1.1"
      />
    </svg>
  )
}
