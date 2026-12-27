import React from 'react';
import { Sparkles } from 'lucide-react';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const HeroBanner: React.FC = () => {
  const greeting = getTimeGreeting();

  return (
    <section
      aria-label="Welcome section"
      className="relative overflow-hidden rounded-2xl border border-[#8eb839]/25 bg-gradient-to-br from-[#eef4e4] via-[#e7f0d9] to-[#dce8c7] p-6 shadow-xs dark:border-[#a9d155]/15 dark:from-[#131912] dark:via-[#182115] dark:to-[#1f2b1a] sm:p-7"
    >
      {/* Subtle atmospheric sage/lime glows */}
      <div
        className="pointer-events-none absolute -top-24 right-14 h-64 w-64 rounded-full bg-[#a9d155]/25 blur-3xl dark:bg-[#a9d155]/12"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#6e9428]/15 blur-3xl dark:bg-[#5c7d22]/15"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
        {/* Left copy */}
        <div className="max-w-xl space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#6e9428]/25 bg-white/75 px-3 py-1 text-[11.5px] font-semibold text-[#476418] backdrop-blur-xs dark:border-[#a9d155]/20 dark:bg-[#212d1a]/85 dark:text-[#bae068]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{greeting} · Ready to study</span>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight text-[#141911] dark:text-[#f5f8f2] sm:text-[30px] sm:leading-tight">
            Your Personal AI Study Space
          </h1>

          <p className="text-[14px] leading-relaxed text-[#4b5647] dark:text-[#b4c0b0] sm:text-[15.5px]">
            Learn smarter, understand better and stay on track with AI.
          </p>
        </div>

        {/* Right AI-powered learning visual illustration */}
        <div className="relative flex shrink-0 items-center justify-center md:justify-end">
          <div className="w-full max-w-[270px] sm:max-w-[300px]">
            <svg
              viewBox="0 0 320 165"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-auto w-full"
              role="img"
              aria-label="AI-powered learning workspace illustration"
            >
              {/* Soft connecting neural arc */}
              <path
                d="M28 128C74 96 118 118 168 88C218 58 262 72 296 42"
                stroke="url(#studyArc)"
                strokeWidth="18"
                strokeLinecap="round"
                opacity="0.2"
              />

              {/* Floating HTML Notes Card */}
              <g transform="translate(18, 22)">
                <rect
                  width="74"
                  height="52"
                  rx="11"
                  className="fill-white/90 stroke-[#f59e0b]/40 dark:fill-[#1d231a] dark:stroke-[#fbbf24]/30"
                  strokeWidth="1.2"
                />
                <rect x="12" y="13" width="32" height="5" rx="2.5" className="fill-[#f59e0b]/80" />
                <rect x="12" y="24" width="50" height="4" rx="2" className="fill-[#8fa088]/40" />
                <rect x="12" y="34" width="38" height="4" rx="2" className="fill-[#8fa088]/30" />
              </g>

              {/* Floating Attendance / Progress Pill */}
              <g transform="translate(216, 16)">
                <rect
                  width="86"
                  height="42"
                  rx="11"
                  className="fill-white/90 stroke-[#06b6d4]/40 dark:fill-[#1a2224] dark:stroke-[#22d3ee]/30"
                  strokeWidth="1.2"
                />
                <circle cx="20" cy="21" r="8" className="fill-[#06b6d4]/20" />
                <path
                  d="M16.5 21L19 23.5L23.5 18.5"
                  stroke="#22d3ee"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="35" y="14" width="38" height="5" rx="2.5" className="fill-[#22d3ee]/70" />
                <rect x="35" y="24" width="28" height="4" rx="2" className="fill-[#8fa088]/40" />
              </g>

              {/* Central AI Companion */}
              <g transform="translate(114, 42)">
                {/* Outer halo */}
                <circle cx="46" cy="48" r="42" className="fill-[#a9d155]/10 dark:fill-[#a9d155]/8" />
                {/* Antenna */}
                <line
                  x1="46"
                  y1="4"
                  x2="46"
                  y2="16"
                  stroke="#a9d155"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="46" cy="4" r="4" fill="#bae068" />
                {/* Head */}
                <rect
                  x="16"
                  y="15"
                  width="60"
                  height="44"
                  rx="16"
                  className="fill-[#263222] stroke-[#a9d155]/50 dark:fill-[#212b1d]"
                  strokeWidth="1.5"
                />
                {/* Visor */}
                <rect x="24" y="25" width="44" height="22" rx="9" fill="#0f140d" />
                {/* Eyes */}
                <circle cx="37" cy="36" r="3.8" fill="#c084fc" />
                <circle cx="55" cy="36" r="3.8" fill="#c084fc" />
                {/* Body */}
                <rect
                  x="23"
                  y="63"
                  width="46"
                  height="26"
                  rx="11"
                  className="fill-[#304029] stroke-[#a9d155]/30"
                  strokeWidth="1.2"
                />
                <rect x="35" y="73" width="22" height="5" rx="2.5" fill="#a9d155" opacity="0.85" />
              </g>

              {/* Sparkles */}
              <circle cx="88" cy="110" r="3" fill="#c084fc" opacity="0.7" />
              <circle cx="238" cy="108" r="3" fill="#bae068" opacity="0.75" />
              <circle cx="288" cy="86" r="2.5" fill="#22d3ee" opacity="0.65" />

              <defs>
                <linearGradient id="studyArc" x1="28" y1="128" x2="296" y2="42" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#a9d155" />
                  <stop offset="0.5" stopColor="#a855f7" />
                  <stop offset="1" stopColor="#22d3ee" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
};
