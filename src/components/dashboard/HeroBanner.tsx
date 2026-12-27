import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { STUDENT_PROFILE } from '../../data/mockData';

interface HeroBannerProps {
  onExploreFeatures: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ onExploreFeatures }) => {
  return (
    <section
      aria-label="Welcome banner"
      className="relative overflow-hidden rounded-2xl border border-[#8eb839]/25 bg-gradient-to-br from-[#eef4e4] via-[#e6efd7] to-[#dce8c7] p-6 shadow-sm dark:border-[#a9d155]/15 dark:from-[#151c13] dark:via-[#1a2417] dark:to-[#222e1c] sm:p-7"
    >
      {/* Subtle atmospheric sage/lime glows */}
      <div
        className="pointer-events-none absolute -top-20 right-16 h-64 w-64 rounded-full bg-[#a9d155]/25 blur-3xl dark:bg-[#a9d155]/12"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#6e9428]/15 blur-3xl dark:bg-[#5c7d22]/15"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
        {/* Left copy */}
        <div className="max-w-xl space-y-3.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#6e9428]/25 bg-white/70 px-3 py-1 text-[11.5px] font-semibold text-[#476418] backdrop-blur-xs dark:border-[#a9d155]/20 dark:bg-[#232f1c]/80 dark:text-[#bae068]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{STUDENT_PROFILE.semester} · AI Study Workspace</span>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight text-[#141911] dark:text-[#f5f8f2] sm:text-[28px] sm:leading-tight">
            Welcome back, {STUDENT_PROFILE.firstName}!{' '}
            <span className="inline-block origin-bottom-right" role="img" aria-label="wave">
              👋
            </span>
          </h1>

          <p className="text-[14px] leading-relaxed text-[#4b5647] dark:text-[#b4c0b0] sm:text-[15px]">
            Keep learning, stay consistent and achieve your goals.
          </p>

          <div className="pt-1">
            <button
              type="button"
              onClick={onExploreFeatures}
              className="group inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-5 py-2.5 text-[13.5px] font-semibold text-[#0f1608] shadow-sm shadow-[#8eb839]/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#9ec947] hover:shadow-md hover:shadow-[#a9d155]/30 active:translate-y-0 dark:bg-[#b5d95b] dark:hover:bg-[#c3e46d]"
            >
              <span>Explore Features</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

        {/* Right educational illustration */}
        <div className="relative flex shrink-0 items-center justify-center md:justify-end">
          <div className="relative w-full max-w-[290px] sm:max-w-[320px]">
            <svg
              viewBox="0 0 340 190"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-auto w-full drop-shadow-sm"
              role="img"
              aria-label="Student learning with AI assistant illustration"
            >
              {/* Subtle curved backdrop ribbon */}
              <path
                d="M24 156C68 122 118 144 176 112C232 81 278 96 322 64"
                stroke="url(#ribbonGrad)"
                strokeWidth="22"
                strokeLinecap="round"
                opacity="0.22"
              />

              {/* Floating Code Card */}
              <g transform="translate(18, 28)">
                <rect
                  width="64"
                  height="44"
                  rx="10"
                  className="fill-white/85 stroke-[#7aa030]/30 dark:fill-[#1d251b] dark:stroke-[#a9d155]/25"
                  strokeWidth="1.2"
                />
                <text
                  x="16"
                  y="27"
                  className="fill-[#597d1d] dark:fill-[#b5d95b]"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  &lt;/&gt;
                </text>
              </g>

              {/* Floating Formula / Notes Card */}
              <g transform="translate(216, 18)">
                <rect
                  width="86"
                  height="48"
                  rx="10"
                  className="fill-white/85 stroke-[#7aa030]/30 dark:fill-[#1d251b] dark:stroke-[#a9d155]/25"
                  strokeWidth="1.2"
                />
                <rect x="12" y="13" width="38" height="5" rx="2.5" className="fill-[#8eb839]/70" />
                <rect x="12" y="24" width="60" height="4" rx="2" className="fill-[#8fa088]/40" />
                <rect x="12" y="33" width="46" height="4" rx="2" className="fill-[#8fa088]/30" />
              </g>

              {/* Stylized Laptop & Desk */}
              <rect
                x="78"
                y="146"
                width="184"
                height="12"
                rx="6"
                className="fill-[#7c9b49]/35 dark:fill-[#2d3b25]"
              />
              {/* Laptop screen */}
              <rect
                x="96"
                y="92"
                width="92"
                height="56"
                rx="8"
                className="fill-[#232b21] stroke-[#a9d155]/40 dark:fill-[#111610]"
                strokeWidth="1.5"
              />
              <rect x="105" y="102" width="44" height="5" rx="2.5" className="fill-[#b5d95b]" />
              <rect x="105" y="113" width="68" height="4" rx="2" className="fill-[#5e6e58]" />
              <rect x="105" y="122" width="52" height="4" rx="2" className="fill-[#4e5c49]" />
              <circle cx="170" cy="133" r="6" className="fill-[#a9d155]/25" />
              <path
                d="M167.5 133L169.5 135L173 131"
                stroke="#b5d95b"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Friendly AI Study Bot */}
              <g transform="translate(202, 74)">
                {/* Antenna */}
                <line
                  x1="34"
                  y1="0"
                  x2="34"
                  y2="12"
                  stroke="#a9d155"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="34" cy="0" r="4" fill="#bae068" />
                {/* Head */}
                <rect
                  x="8"
                  y="11"
                  width="52"
                  height="40"
                  rx="14"
                  className="fill-[#263222] stroke-[#a9d155]/45 dark:fill-[#222d1e]"
                  strokeWidth="1.5"
                />
                {/* Visor */}
                <rect x="15" y="20" width="38" height="20" rx="8" fill="#0f140d" />
                {/* Eyes */}
                <circle cx="26" cy="30" r="3.5" fill="#bae068" />
                <circle cx="42" cy="30" r="3.5" fill="#bae068" />
                {/* Body */}
                <rect
                  x="14"
                  y="54"
                  width="40"
                  height="22"
                  rx="9"
                  className="fill-[#32422b] stroke-[#a9d155]/30"
                  strokeWidth="1.2"
                />
                <circle cx="34" cy="65" r="4" fill="#a9d155" opacity="0.85" />
              </g>

              {/* Ambient sparkle dots */}
              <circle cx="152" cy="46" r="3" fill="#bae068" opacity="0.7" />
              <circle cx="312" cy="126" r="2.5" fill="#bae068" opacity="0.5" />
              <circle cx="52" cy="112" r="2.5" fill="#8eb839" opacity="0.6" />

              <defs>
                <linearGradient id="ribbonGrad" x1="24" y1="156" x2="322" y2="64" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#8eb839" />
                  <stop offset="1" stopColor="#d2ec8a" />
                </linearGradient>
              </defs>
            </svg>

            <div className="mt-1 flex items-center justify-end">
              <span className="text-[11px] font-medium tracking-wider text-[#556945] uppercase dark:text-[#9cb18c]">
                Dream Big · Learn Smart
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
