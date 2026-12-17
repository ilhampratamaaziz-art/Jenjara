/**
 * Dark Luxury Gold Architectural Office Illustration for the Dashboard Header.
 * Lightweight inline SVG (zero network decode overhead, crisp at all DPRs).
 * Features obsidian mountain silhouettes, sleek multi-wing executive architecture,
 * hairline champagne-gold trim, and warm golden illuminated office windows.
 */
export function ArchitecturalHeaderArt() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none hidden md:block absolute right-0 top-0 bottom-0 w-105 lg:w-130 overflow-hidden"
      style={{
        maskImage:
          'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 18%, black 42%, black 92%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 18%, black 42%, black 92%, transparent 100%)',
      }}
    >
      <svg
        viewBox="0 0 520 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full object-cover object-right-bottom"
        preserveAspectRatio="xMaxYMax slice"
      >
        <defs>
          <radialGradient id="arch-gold-glow" cx="62%" cy="68%" r="48%">
            <stop offset="0%" stopColor="#D6BD8A" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#C5A46D" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#101010" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="arch-window-warm" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F4D795" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#B88E4A" stopOpacity="0.78" />
          </linearGradient>
          <linearGradient id="arch-facade-main" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#26221B" />
            <stop offset="100%" stopColor="#171511" />
          </linearGradient>
          <linearGradient id="arch-terrace-reflect" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C5A46D" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#141310" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Warm ambient golden halo behind the pavilion */}
        <rect x="110" y="0" width="410" height="140" fill="url(#arch-gold-glow)" />

        {/* Distant obsidian hills & contour ridges */}
        <path
          d="M10 140 C85 96, 155 100, 228 114 C295 126, 390 84, 520 104 L520 140 Z"
          fill="#161411"
        />
        <path
          d="M95 140 C175 112, 260 120, 350 102 C415 90, 470 106, 520 112 L520 140 Z"
          fill="#1D1A15"
        />
        <path
          d="M45 122 C130 98, 225 112, 320 96"
          stroke="#4F4534"
          strokeWidth="0.75"
          strokeOpacity="0.45"
        />

        {/* Left modern executive wing */}
        <rect
          x="198"
          y="60"
          width="74"
          height="64"
          rx="1"
          fill="#1B1914"
          stroke="#3E3629"
          strokeWidth="1"
        />
        <line x1="195" y1="60" x2="274" y2="60" stroke="#C5A46D" strokeWidth="1.6" strokeOpacity="0.8" />
        <g fill="url(#arch-window-warm)" opacity="0.78">
          <rect x="207" y="69" width="11" height="12" rx="1" />
          <rect x="223" y="69" width="11" height="12" rx="1" />
          <rect x="239" y="69" width="11" height="12" rx="1" />
          <rect x="255" y="69" width="9" height="12" rx="1" opacity="0.55" />
          <rect x="207" y="87" width="11" height="13" rx="1" opacity="0.55" />
          <rect x="223" y="87" width="11" height="13" rx="1" />
          <rect x="239" y="87" width="11" height="13" rx="1" />
          <rect x="255" y="87" width="9" height="13" rx="1" opacity="0.65" />
        </g>

        {/* Central two-tier glass pavilion */}
        <rect
          x="268"
          y="36"
          width="126"
          height="88"
          rx="1"
          fill="url(#arch-facade-main)"
          stroke="#4A4132"
          strokeWidth="1.1"
        />
        {/* Sleek flat executive parapet & stepped canopy */}
        <rect x="282" y="25" width="98" height="11" rx="1" fill="#211D17" stroke="#4A4132" strokeWidth="0.9" />
        <line x1="264" y1="36" x2="398" y2="36" stroke="#D6BD8A" strokeWidth="1.8" strokeOpacity="0.88" />
        <line x1="280" y1="25" x2="382" y2="25" stroke="#C5A46D" strokeWidth="1.2" strokeOpacity="0.7" />

        {/* Upper clerestory lit windows */}
        <g fill="url(#arch-window-warm)">
          <rect x="278" y="45" width="14" height="15" rx="1" opacity="0.78" />
          <rect x="297" y="45" width="14" height="15" rx="1" opacity="0.95" />
          <rect x="316" y="45" width="14" height="15" rx="1" opacity="0.9" />
          <rect x="335" y="45" width="14" height="15" rx="1" opacity="0.95" />
          <rect x="354" y="45" width="14" height="15" rx="1" opacity="0.72" />
          <rect x="373" y="45" width="12" height="15" rx="1" opacity="0.85" />
        </g>

        {/* Tall main floor glass bays */}
        <g fill="url(#arch-window-warm)">
          <rect x="278" y="68" width="16" height="32" rx="1" opacity="0.72" />
          <rect x="299" y="68" width="16" height="32" rx="1" opacity="0.95" />
          <rect x="320" y="68" width="18" height="32" rx="1" opacity="1" />
          <rect x="343" y="68" width="16" height="32" rx="1" opacity="0.9" />
          <rect x="364" y="68" width="16" height="32" rx="1" opacity="0.76" />
        </g>

        {/* Structural mullions */}
        <g stroke="#2F2920" strokeWidth="1.5">
          <line x1="296" y1="65" x2="296" y2="124" />
          <line x1="317" y1="65" x2="317" y2="124" />
          <line x1="340" y1="65" x2="340" y2="124" />
          <line x1="361" y1="65" x2="361" y2="124" />
        </g>

        {/* Illuminated terrace & warm gold ground reflection */}
        <rect
          x="272"
          y="104"
          width="118"
          height="20"
          fill="#1B1813"
          stroke="#4A4132"
          strokeWidth="0.9"
        />
        <rect x="312" y="106" width="32" height="18" fill="url(#arch-window-warm)" opacity="0.85" />

        {/* Right executive wing */}
        <rect
          x="394"
          y="54"
          width="78"
          height="70"
          rx="1"
          fill="#1B1914"
          stroke="#3E3629"
          strokeWidth="1"
        />
        <line x1="392" y1="54" x2="475" y2="54" stroke="#C5A46D" strokeWidth="1.6" strokeOpacity="0.8" />
        <g fill="url(#arch-window-warm)">
          <rect x="404" y="64" width="12" height="15" rx="1" opacity="0.76" />
          <rect x="422" y="64" width="12" height="15" rx="1" opacity="0.92" />
          <rect x="440" y="64" width="12" height="15" rx="1" opacity="0.68" />
          <rect x="456" y="64" width="9" height="15" rx="1" opacity="0.84" />
          <rect x="404" y="86" width="12" height="15" rx="1" opacity="0.86" />
          <rect x="422" y="86" width="12" height="15" rx="1" opacity="0.62" />
          <rect x="440" y="86" width="12" height="15" rx="1" opacity="0.9" />
          <rect x="456" y="86" width="9" height="15" rx="1" opacity="0.55" />
        </g>

        {/* Stylized nocturnal foliage */}
        <g>
          <ellipse cx="176" cy="100" rx="14" ry="18" fill="#1F1C16" stroke="#373127" strokeWidth="0.8" />
          <ellipse cx="190" cy="106" rx="10" ry="13" fill="#191612" />
          <ellipse cx="484" cy="100" rx="15" ry="19" fill="#1F1C16" stroke="#373127" strokeWidth="0.8" />
        </g>

        {/* Subtle warm gold ground reflection band */}
        <rect x="190" y="124" width="300" height="16" fill="url(#arch-terrace-reflect)" />
        <line
          x1="130"
          y1="124"
          x2="510"
          y2="124"
          stroke="#C5A46D"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}
