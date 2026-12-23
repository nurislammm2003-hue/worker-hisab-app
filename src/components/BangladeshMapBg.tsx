export function BangladeshMapBg() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none fixed inset-0 z-0 overflow-hidden flex items-center justify-center lg:pl-64"
    >
      <svg
        viewBox="0 0 420 560"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[360px] sm:w-[450px] lg:w-[520px] max-w-[94vw] h-auto opacity-[0.06] dark:opacity-[0.085] blur-[1.4px] transform -translate-y-4"
      >
        <defs>
          <linearGradient id="bdMapGrad" x1="80" y1="30" x2="350" y2="520" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#006A4E" />
            <stop offset="70%" stopColor="#006A4E" />
            <stop offset="100%" stopColor="#055841" />
          </linearGradient>
        </defs>

        {/* Subtle authentic silhouette of Bangladesh */}
        <path
          d="M116 32 L138 24 L154 34 L172 52 L166 74 L182 88 L176 112 L205 118 L244 126 L278 118 L314 128 L334 148 L316 168 L302 184 L320 205 L298 228 L286 254 L298 278 L286 306 L304 328 L336 336 L354 358 L350 398 L368 432 L374 472 L364 510 L346 530 L336 502 L322 464 L314 422 L292 396 L264 388 L238 416 L216 426 L194 422 L176 436 L148 432 L126 424 L112 396 L118 364 L106 334 L118 308 L98 286 L80 264 L68 232 L76 202 L58 186 L64 156 L92 138 L94 106 L82 78 L98 52 Z"
          fill="url(#bdMapGrad)"
          stroke="#006A4E"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Delicate stylized Jamuna / Padma / Meghna river lines */}
        <path
          d="M158 70 C156 125, 166 175, 174 228 C180 268, 206 305, 244 356"
          stroke="#FFFFFF"
          strokeOpacity="0.6"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M94 218 C134 238, 172 256, 204 282"
          stroke="#FFFFFF"
          strokeOpacity="0.5"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M276 154 C256 196, 246 244, 244 356"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Soft Bangladesh flag red center accent */}
        <circle cx="208" cy="248" r="14" fill="#F42A41" fillOpacity="0.65" />
        <circle cx="208" cy="248" r="24" stroke="#F42A41" strokeOpacity="0.35" strokeWidth="2" />
      </svg>
    </div>
  );
}
