"use client";

import { motion } from "framer-motion";

export type LinguaBrandMotionVariant = "full" | "loader" | "inline" | "mini";

/**
 * Classic rounded BookOpen SVG paths (center spine + two symmetrical rounded pages)
 * drawn smoothly with Framer Motion pathLength.
 */
function BookOpenPaths({
  loop,
  compact = false,
}: {
  loop: boolean;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#F43F5E"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <motion.path
          d="M12 7v14"
          animate={{ pathLength: [0.2, 1, 1, 0.2], opacity: [0.4, 1, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.path
          d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"
          animate={{ pathLength: [0, 1, 1, 0], opacity: [0.3, 1, 1, 0.3] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        />
      </svg>
    );
  }

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#F43F5E"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Center spine */}
      <motion.path
        d="M12 7v14"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={
          loop
            ? {
                pathLength: [0, 0, 1, 1, 0],
                opacity: [0, 0, 1, 1, 0],
              }
            : { pathLength: 1, opacity: 1 }
        }
        transition={
          loop
            ? {
                duration: 2.2,
                times: [0, 0.36, 0.56, 0.82, 1],
                repeat: Infinity,
                ease: "easeInOut",
              }
            : { duration: 0.45, delay: 0.88, ease: [0.22, 1, 0.36, 1] }
        }
      />
      {/* Left & right symmetrical rounded pages */}
      <motion.path
        d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={
          loop
            ? {
                pathLength: [0, 0, 1, 1, 0],
                opacity: [0, 0, 1, 1, 0],
              }
            : { pathLength: 1, opacity: 1 }
        }
        transition={
          loop
            ? {
                duration: 2.2,
                times: [0, 0.38, 0.62, 0.82, 1],
                repeat: Infinity,
                ease: "easeInOut",
              }
            : { duration: 0.58, delay: 0.92, ease: [0.22, 1, 0.36, 1] }
        }
      />
    </svg>
  );
}

/**
 * Editorial Serif Lingua wordmark with Ruby-Rose (#F43F5E) i-dot.
 */
function LinguaWordmark() {
  return (
    <span className="relative inline-flex items-baseline font-display text-[36px] font-semibold leading-none tracking-tight text-[#18181B] dark:text-[#FAFAFA]">
      <span>L</span>
      <span className="relative inline-block">
        <span>ı</span>
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-[3px] h-[5.5px] w-[5.5px] -translate-x-1/2 rounded-full bg-[#F43F5E]"
        />
      </span>
      <span>ngua</span>
    </span>
  );
}

/**
 * Native SVG + Framer Motion Lingua Brand Animation.
 * Sequence: Pink Squircle at center -> Split (Squircle right, Lingua left) -> Morph to Glass BookOpen icon.
 * Forces dir="ltr" so animation direction is identical on Arabic RTL pages.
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
  if (variant === "inline" || variant === "mini") {
    return (
      <span
        dir="ltr"
        className={`inline-flex items-center gap-2 select-none ${className}`}
        aria-label={label ?? "جاري التحميل"}
      >
        <motion.span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/90 shadow-sm dark:border-white/15 dark:bg-[#161822]"
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <BookOpenPaths loop compact />
        </motion.span>
        {label && (
          <span
            dir="rtl"
            className="text-xs font-semibold text-[#18181B] dark:text-[#FAFAFA]"
          >
            {label}
          </span>
        )}
      </span>
    );
  }

  const isLoop = variant === "loader";

  return (
    <div
      dir="ltr"
      className={`inline-flex flex-col items-center justify-center gap-3 select-none ${className}`}
      role={isLoop ? "status" : undefined}
      aria-live={isLoop ? "polite" : undefined}
    >
      {/* Fixed-width horizontal stage so split motion stays perfectly centered */}
      <div className="relative flex h-14 w-[212px] items-center justify-center">
        {/* Masked Wordmark emerging to the LEFT (-x) */}
        <div className="flex h-14 w-[142px] items-center justify-end overflow-hidden pe-2">
          <motion.div
            initial={{ x: 82, opacity: 0 }}
            animate={
              isLoop
                ? {
                    x: [82, 82, 0, 0, 82],
                    opacity: [0, 0, 1, 1, 0],
                  }
                : { x: 0, opacity: 1 }
            }
            transition={
              isLoop
                ? {
                    duration: 2.2,
                    times: [0, 0.14, 0.4, 0.8, 1],
                    repeat: Infinity,
                    ease: [0.22, 1, 0.36, 1],
                  }
                : {
                    duration: 0.65,
                    delay: 0.28,
                    ease: [0.22, 1, 0.36, 1],
                  }
            }
          >
            <LinguaWordmark />
          </motion.div>
        </div>

        {/* Squircle starting centered (x = -72) -> sliding RIGHT (x = 0) -> Morphing into Glass BookOpen */}
        <motion.div
          className="relative flex h-12 w-12 shrink-0 items-center justify-center"
          initial={{ x: -72, scale: 0.82, opacity: 0 }}
          animate={
            isLoop
              ? {
                  x: [-72, -72, 0, 0, -72],
                  scale: [0.92, 1, 1, 1, 0.92],
                  opacity: [1, 1, 1, 1, 1],
                }
              : { x: 0, scale: 1, opacity: 1 }
          }
          transition={
            isLoop
              ? {
                  duration: 2.2,
                  times: [0, 0.14, 0.4, 0.8, 1],
                  repeat: Infinity,
                  ease: [0.22, 1, 0.36, 1],
                }
              : {
                  duration: 0.72,
                  delay: 0.12,
                  ease: [0.22, 1, 0.36, 1],
                }
          }
        >
          {/* Layer A: Glass Frame (revealed on morph) */}
          <motion.div
            className="absolute inset-0 rounded-[14px] border border-rose-200 bg-rose-50/90 shadow-lg shadow-rose-500/10 dark:border-white/15 dark:bg-[#161822]"
            initial={{ opacity: 0 }}
            animate={
              isLoop
                ? { opacity: [0, 0, 1, 1, 0] }
                : { opacity: 1 }
            }
            transition={
              isLoop
                ? {
                    duration: 2.2,
                    times: [0, 0.36, 0.5, 0.82, 0.96],
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
                : { duration: 0.4, delay: 0.82, ease: "easeInOut" }
            }
          />

          {/* Layer B: Pink Gradient Squircle (fades out smoothly during morph) */}
          <motion.div
            className="absolute inset-0 rounded-[14px] bg-gradient-to-br from-[#F43F5E] to-[#E11D48] shadow-lg shadow-[#F43F5E]/35"
            initial={{ opacity: 1 }}
            animate={
              isLoop
                ? { opacity: [1, 1, 0, 0, 1] }
                : { opacity: 0 }
            }
            transition={
              isLoop
                ? {
                    duration: 2.2,
                    times: [0, 0.36, 0.5, 0.82, 0.96],
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
                : { duration: 0.4, delay: 0.82, ease: "easeInOut" }
            }
          />

          {/* Layer C: Open Book SVG drawn smoothly inside the morphed frame */}
          <div className="relative z-10 flex items-center justify-center">
            <BookOpenPaths loop={isLoop} />
          </div>
        </motion.div>
      </div>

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
