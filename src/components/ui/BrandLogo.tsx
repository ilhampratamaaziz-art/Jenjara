import { useId } from 'react';

export function BrandLogo({
  collapsed = false,
  size = 'md',
}: {
  collapsed?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const uid = useId();
  const grad1 = `${uid}-g1`;
  const grad2 = `${uid}-g2`;
  const iconSize = size === 'lg' ? 42 : size === 'sm' ? 32 : 36;

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className="relative flex items-center justify-center rounded-xl shrink-0"
        style={{ width: iconSize, height: iconSize }}
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={grad1} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#78BDF5" />
              <stop offset="100%" stopColor="#3D8CE5" />
            </linearGradient>
            <linearGradient id={grad2} x1="10" y1="10" x2="28" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#B9AEFF" />
              <stop offset="100%" stopColor="#78BDF5" />
            </linearGradient>
          </defs>
          {/* Back layered wing */}
          <path
            d="M8 21.5L16.5 13L21 17.5L12.5 26C11.2 27.3 9.1 27.3 7.8 26C6.6 24.8 6.6 22.8 8 21.5Z"
            fill={`url(#${grad2})`}
            opacity="0.88"
          />
          {/* Front layered ascending chevron */}
          <path
            d="M17.2 8.8C18.5 7.5 20.6 7.5 21.9 8.8L31.4 18.3C32.7 19.6 32.7 21.7 31.4 23L21.9 32.5C20.6 33.8 18.5 33.8 17.2 32.5C15.9 31.2 15.9 29.1 17.2 27.8L24.4 20.6L17.2 13.5C15.9 12.2 15.9 10.1 17.2 8.8Z"
            fill={`url(#${grad1})`}
          />
          {/* Subtle highlight spark */}
          <circle cx="13.5" cy="12" r="2.6" fill="#9BD1FA" />
        </svg>
      </div>
      {!collapsed && (
        <div className="leading-tight min-w-0">
          <div className="font-display font-extrabold tracking-tight text-[#25354C] text-lg">
            JENJARA
          </div>
          <div className="text-[11px] font-medium text-[#70829A] tracking-wide">
            Approval Workspace
          </div>
        </div>
      )}
    </div>
  );
}
