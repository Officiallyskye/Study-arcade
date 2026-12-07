import React from 'react';
import { AvatarFaceId, AvatarTintId, getAvatarTint } from '@/src/lib/hero-modules';

export interface AutoMoodContext {
  overdueCount: number;
  openTaskCount: number;
  streak: number;
  hour?: number;
}

export function resolveAvatarExpression(
  face: AvatarFaceId,
  mood?: AutoMoodContext,
): Exclude<AvatarFaceId, 'auto'> {
  if (face !== 'auto') return face;
  if (!mood) return 'happy';
  const hour = mood.hour ?? new Date().getHours();
  if (mood.overdueCount > 0) return 'focused';
  if (mood.openTaskCount === 0) return 'wink';
  if (mood.streak >= 3) return 'starry';
  if (hour >= 22 || hour < 5) return 'sleepy';
  return 'happy';
}

interface AvatarFaceScreenProps {
  face: AvatarFaceId;
  tint: AvatarTintId;
  mood?: AutoMoodContext;
  className?: string;
  iconClassName?: string;
  animateBlink?: boolean;
  onClick?: () => void;
  title?: string;
  ariaLabel?: string;
}

export const AvatarFaceGlyph: React.FC<{
  expression: Exclude<AvatarFaceId, 'auto'>;
  className?: string;
  animateBlink?: boolean;
}> = ({ expression, className = 'h-9 w-9', animateBlink = true }) => {
  const eyeClass = animateBlink ? 'pip-eye' : '';

  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      {expression === 'happy' && (
        <>
          <circle cx="17" cy="20" r="2.7" fill="currentColor" className={eyeClass} />
          <circle cx="31" cy="20" r="2.7" fill="currentColor" className={eyeClass} />
          <path
            d="M17 28.5C19.5 32.5 28.5 32.5 31 28.5"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      )}

      {expression === 'focused' && (
        <>
          <path
            d="M12.5 16.5L20 19.5"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M35.5 16.5L28 19.5"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <rect x="14.5" y="20.5" width="4.8" height="3.6" rx="1.6" fill="currentColor" />
          <rect x="28.7" y="20.5" width="4.8" height="3.6" rx="1.6" fill="currentColor" />
          <path
            d="M19 30.5H29"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      )}

      {expression === 'wink' && (
        <>
          <circle cx="16.5" cy="20" r="2.7" fill="currentColor" className={eyeClass} />
          <path
            d="M27.5 20.5C29 17.8 32.5 17.8 34 20.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M17 28.5C20 33 28.5 32.8 31.5 28"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="12.5" cy="25.5" r="1.4" fill="currentColor" opacity="0.45" />
          <circle cx="35.5" cy="25.5" r="1.4" fill="currentColor" opacity="0.45" />
        </>
      )}

      {expression === 'starry' && (
        <>
          <path
            d="M16.5 14.5L18.1 18.4L22 20L18.1 21.6L16.5 25.5L14.9 21.6L11 20L14.9 18.4L16.5 14.5Z"
            fill="currentColor"
          />
          <path
            d="M31.5 14.5L33.1 18.4L37 20L33.1 21.6L31.5 25.5L29.9 21.6L26 20L29.9 18.4L31.5 14.5Z"
            fill="currentColor"
          />
          <path
            d="M17.5 29C20.5 34 27.5 34 30.5 29"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      )}

      {expression === 'sleepy' && (
        <>
          <path
            d="M13 21C14.8 23.2 18.7 23.2 20.5 21"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M27.5 21C29.3 23.2 33.2 23.2 35 21"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="24" cy="30.5" r="2.7" stroke="currentColor" strokeWidth="2.8" />
          <path
            d="M34.5 12H38.5L34.5 16H38.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.75"
          />
        </>
      )}

      {expression === 'cat' && (
        <>
          <circle cx="16.5" cy="19.5" r="2.6" fill="currentColor" className={eyeClass} />
          <circle cx="31.5" cy="19.5" r="2.6" fill="currentColor" className={eyeClass} />
          <path
            d="M16 28C17.8 31.2 22.2 31.2 24 27.8C25.8 31.2 30.2 31.2 32 28"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M9.5 24H13M35 24H38.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
        </>
      )}

      {expression === 'bot' && (
        <>
          <rect
            x="10"
            y="14"
            width="28"
            height="13"
            rx="4"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <rect x="15" y="18.2" width="4.5" height="4.5" rx="1" fill="currentColor" className={eyeClass} />
          <rect x="28.5" y="18.2" width="4.5" height="4.5" rx="1" fill="currentColor" className={eyeClass} />
          <path
            d="M18 32.5H21.5M23.5 32.5H25.5M27.5 32.5H30"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
};

export const AvatarFaceScreen: React.FC<AvatarFaceScreenProps> = ({
  face,
  tint,
  mood,
  className = 'h-16 w-16 sm:h-[74px] sm:w-[74px]',
  iconClassName = 'h-9 w-9 sm:h-10 sm:w-10',
  animateBlink = true,
  onClick,
  title,
  ariaLabel,
}) => {
  const palette = getAvatarTint(tint);
  const expression = resolveAvatarExpression(face, mood);

  const inner = (
    <>
      <div className="halftone pointer-events-none absolute inset-0 bg-white/25" />
      <AvatarFaceGlyph
        expression={expression}
        className={`relative z-10 ${iconClassName}`}
        animateBlink={animateBlink}
      />
    </>
  );

  const sharedClass = `squircle relative flex shrink-0 items-center justify-center overflow-hidden border-[3px] border-outline shadow-[0_3px_0_0_var(--shadow-ink)] transition-transform duration-150 ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        aria-label={ariaLabel ?? `Avatar expression: ${expression}`}
        className={`${sharedClass} cursor-pointer hover:scale-[1.04] active:scale-[0.94]`}
        style={{ backgroundColor: palette.bg, color: palette.fg }}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      className={sharedClass}
      style={{ backgroundColor: palette.bg, color: palette.fg }}
      aria-label={ariaLabel}
    >
      {inner}
    </div>
  );
};
