"use client";

import { motion } from "framer-motion";

export type LinguaBrandMotionVariant = "full" | "loader" | "mini";

/**
 * Native SVG + Framer Motion animated Lingua brand mark.
 * 100% transparent background, adapts to light (#18181B) and dark (#FAFAFA) modes.
 * Squircle (#E11D48) and 4-point star (#FFFFFF) remain consistent in both modes.
 */
export default function LinguaBrandMotion({
  variant = "loader",
  label,
  className = "",
}: {
  variant?: LinguaBrandMotionVariant;
  label?: string;
  className?: string;
}) {
  if (variant === "mini") {
    return (
      <span
        dir="ltr"
        className={`inline-flex items-center gap-2 select-none ${className}`}
        aria-label={label ?? "جاري التحميل"}
      >
        <motion.svg
          width="24"
          height="24"
          viewBox="0 0 48 48"
          fill="none"
          className="shrink-0 overflow-visible"
          animate={{ scale: [1, 1.07, 1], rotate: [0, 6, 0, -4, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <rect
            x="4"
            y="4"
            width="40"
            height="40"
            rx="12"
            fill="#E11D48"
            style={{ filter: "drop-shadow(0 4px 10px rgba(225,29,72,0.4))" }}
          />
          <motion.path
            d="M24 11 C25.2 19.5 28.5 22.8 37 24 C28.5 25.2 25.2 28.5 24 37 C22.8 28.5 19.5 25.2 11 24 C19.5 22.8 22.8 19.5 24 11 Z"
            fill="#FFFFFF"
            style={{ transformOrigin: "24px 24px" }}
            animate={{ rotate: [0, 90, 180], scale: [0.92, 1.08, 0.92] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.svg>
        {label && (
          <span className="text-xs font-semibold text-[#18181B] dark:text-[#FAFAFA]">
            {label}
          </span>
        )}
      </span>
    );
  }

  if (variant === "loader") {
    return (
      <div
        dir="ltr"
        className={`inline-flex flex-col items-center justify-center gap-3 select-none ${className}`}
        role="status"
        aria-live="polite"
      >
        <svg
          width="220"
          height="64"
          viewBox="0 0 220 64"
          fill="none"
          className="overflow-visible text-[#18181B] dark:text-[#FAFAFA]"
        >
          {/* Wordmark: Lingua with dotless ı so the i-dot animates smoothly */}
          <text
            x="16"
            y="44"
            fill="currentColor"
            className="font-display"
            fontSize="38"
            fontWeight="600"
            letterSpacing="-0.5"
          >
            Lıngua
          </text>

          {/* Animated floating i-dot */}
          <motion.circle
            cx="45.5"
            cy="15.5"
            r="3"
            fill="currentColor"
            animate={{
              y: [0, -6, 0.8, 0],
              scale: [1, 0.88, 1.12, 1],
              opacity: [0.9, 1, 1, 0.9],
            }}
            transition={{
              duration: 1.8,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          {/* Breathing & subtly tilting Ruby Squircle + spinning 4-point star */}
          <motion.g
            style={{ transformOrigin: "178px 32px" }}
            animate={{
              scale: [1, 1.06, 1],
              rotate: [0, 10, -4, 0],
            }}
            transition={{
              duration: 1.8,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <rect
              x="156"
              y="10"
              width="44"
              height="44"
              rx="13"
              fill="#E11D48"
              style={{
                filter: "drop-shadow(0 8px 18px rgba(225, 29, 72, 0.42))",
              }}
            />
            <motion.path
              d="M178 18 C179.4 27 183 30.6 192 32 C183 33.4 179.4 37 178 46 C176.6 37 173 33.4 164 32 C173 30.6 176.6 27 178 18 Z"
              fill="#FFFFFF"
              style={{ transformOrigin: "178px 32px" }}
              animate={{
                rotate: [0, 90, 180],
                scale: [0.9, 1.1, 0.9],
              }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
            {/* Soft cross-ray glint */}
            <motion.g
              stroke="#FFFFFF"
              strokeWidth="1.2"
              strokeLinecap="round"
              animate={{ opacity: [0, 0.85, 0] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <line x1="178" y1="12" x2="178" y2="15" />
              <line x1="178" y1="49" x2="178" y2="52" />
              <line x1="158" y1="32" x2="161" y2="32" />
              <line x1="195" y1="32" x2="198" y2="32" />
            </motion.g>
          </motion.g>
        </svg>

        {label && (
          <p
            dir="rtl"
            className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400"
          >
            {label}
          </p>
        )}
      </div>
    );
  }

  // variant === "full" — 5-phase choreographed brand reveal
  return (
    <div
      dir="ltr"
      className={`inline-flex flex-col items-center justify-center gap-2 select-none ${className}`}
    >
      <svg
        width="250"
        height="76"
        viewBox="0 0 250 76"
        fill="none"
        className="overflow-visible text-[#18181B] dark:text-[#FAFAFA]"
      >
        <defs>
          <clipPath id="lingua-word-reveal-clip">
            <motion.rect
              x="16"
              y="0"
              height="76"
              initial={{ width: 0 }}
              animate={{ width: 162 }}
              transition={{ duration: 0.65, delay: 0.95, ease: [0.22, 1, 0.36, 1] }}
            />
          </clipPath>
        </defs>

        {/* Faint typographic guide lines (Phase 3) that appear briefly then vanish */}
        <motion.g
          stroke="currentColor"
          strokeWidth="0.6"
          strokeDasharray="3 3"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.25, 0] }}
          transition={{ duration: 0.9, delay: 0.9 }}
        >
          <line x1="16" y1="24" x2="176" y2="24" />
          <line x1="16" y1="52" x2="176" y2="52" />
        </motion.g>

        {/* Phase 3: Serif Wordmark revealed as squircle slides right */}
        <g clipPath="url(#lingua-word-reveal-clip)">
          <text
            x="22"
            y="52"
            fill="currentColor"
            className="font-display"
            fontSize="44"
            fontWeight="600"
            letterSpacing="-0.5"
          >
            Lıngua
          </text>
        </g>

        {/* Phase 4: Arcing i-Dot with subtle motion trail + elastic settle */}
        <motion.path
          d="M 102 8 Q 76 -4 56.5 18.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: [0, 1, 1], opacity: [0, 0.35, 0] }}
          transition={{ duration: 0.55, delay: 1.55, ease: "easeOut" }}
        />
        <motion.circle
          cx="56.5"
          cy="19"
          r="3.4"
          fill="currentColor"
          initial={{ opacity: 0, x: 46, y: -14, scale: 0.5 }}
          animate={{
            opacity: [0, 1, 1, 1],
            x: [46, 18, 0, 0],
            y: [-14, -22, 2.5, 0],
            scale: [0.5, 1.15, 0.92, 1],
          }}
          transition={{
            duration: 0.65,
            delay: 1.55,
            times: [0, 0.45, 0.82, 1],
            ease: [0.22, 1, 0.36, 1],
          }}
        />

        {/* Phases 1, 2, 3 & 5: Ruby Squircle + Star Spin + Sparkles + Slide-Reveal + Glint */}
        <motion.g
          style={{ transformOrigin: "204px 38px" }}
          initial={{ x: -80, scale: 0, rotate: -14, opacity: 0 }}
          animate={{
            x: [-80, -80, -80, 0, 0],
            scale: [0, 1.08, 1, 1.03, 1],
            rotate: [-14, 0, 0, 22, 0],
            opacity: [0, 1, 1, 1, 1],
          }}
          transition={{
            duration: 1.6,
            times: [0, 0.22, 0.55, 0.82, 1],
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {/* Squircle body */}
          <rect
            x="180"
            y="14"
            width="48"
            height="48"
            rx="14"
            fill="#E11D48"
            style={{
              filter: "drop-shadow(0 10px 22px rgba(225, 29, 72, 0.45))",
            }}
          />

          {/* Fine arc flash (Phase 2) */}
          <motion.circle
            cx="204"
            cy="38"
            r="17"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeDasharray="24 85"
            fill="none"
            style={{ transformOrigin: "204px 38px" }}
            initial={{ opacity: 0, rotate: -60 }}
            animate={{ opacity: [0, 0.8, 0], rotate: [-60, 140, 220] }}
            transition={{ duration: 0.7, delay: 0.35, ease: "easeOut" }}
          />

          {/* 4-point white star (Phase 2 spin & settle) */}
          <motion.path
            d="M204 22 C205.6 32.2 209.8 36.4 220 38 C209.8 39.6 205.6 43.8 204 54 C202.4 43.8 198.2 39.6 188 38 C198.2 36.4 202.4 32.2 204 22 Z"
            fill="#FFFFFF"
            style={{ transformOrigin: "204px 38px" }}
            initial={{ scale: 0, rotate: -90, opacity: 0 }}
            animate={{
              scale: [0, 1.18, 1],
              rotate: [-90, 15, 0],
              opacity: [0, 1, 1],
            }}
            transition={{
              duration: 0.65,
              delay: 0.32,
              ease: [0.22, 1, 0.36, 1],
            }}
          />

          {/* Micro sparkle bursts (Phase 2) */}
          {[
            { cx: 191, cy: 25, delay: 0.45 },
            { cx: 218, cy: 26, delay: 0.52 },
            { cx: 217, cy: 50, delay: 0.58 },
          ].map((sp, idx) => (
            <motion.circle
              key={idx}
              cx={sp.cx}
              cy={sp.cy}
              r="1.8"
              fill="#FFFFFF"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.4, 0], opacity: [0, 1, 0] }}
              transition={{ duration: 0.45, delay: sp.delay }}
            />
          ))}

          {/* Phase 5: Star Glint cross-rays */}
          <motion.g
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinecap="round"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, 0.95, 0], scale: [0.6, 1.15, 1] }}
            style={{ transformOrigin: "204px 38px" }}
            transition={{ duration: 0.7, delay: 2.1, ease: "easeOut" }}
          >
            <line x1="204" y1="15" x2="204" y2="20" />
            <line x1="204" y1="56" x2="204" y2="61" />
            <line x1="181" y1="38" x2="186" y2="38" />
            <line x1="222" y1="38" x2="227" y2="38" />
          </motion.g>
        </motion.g>
      </svg>

      {label && (
        <p
          dir="rtl"
          className="text-xs font-semibold text-slate-500 dark:text-slate-400"
        >
          {label}
        </p>
      )}
    </div>
  );
}
