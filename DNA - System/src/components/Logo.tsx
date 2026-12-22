/**
 * Tambour DNA wordmark — the brand's turquoise paint-can lid with a DNA helix
 * rising out of a paint drop. Turquoise is Tambour's real signature colour.
 */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className="shrink-0 drop-shadow-sm"
      aria-label="Tambour DNA"
    >
      <defs>
        <linearGradient id="tdna-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1FB8C2" />
          <stop offset="1" stopColor="#057F8A" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="15" fill="url(#tdna-bg)" />
      {/* paint drop */}
      <path d="M32 13 C32 13 19 30 19 40 a13 13 0 0 0 26 0 C45 30 32 13 32 13 Z" fill="#F4FBFB" />
      {/* DNA double-helix inside the drop */}
      <g stroke="#069BA6" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M27 30 C37 34 27 40 37 44" />
        <path d="M37 30 C27 34 37 40 27 44" />
      </g>
      <g stroke="#F5A623" strokeWidth="2.2" strokeLinecap="round">
        <line x1="29.2" y1="32.4" x2="34.8" y2="32.4" />
        <line x1="29.2" y1="41.6" x2="34.8" y2="41.6" />
      </g>
      {/* amber accent dot */}
      <circle cx="32" cy="37" r="1.7" fill="#F5A623" />
    </svg>
  );
}
