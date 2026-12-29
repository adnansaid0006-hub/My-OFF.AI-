import React, { useEffect, useRef, useState } from 'react';
import { getActiveSpeechLevel } from '../utils/speech';

export type AvatarPhase = 'starting' | 'listening' | 'thinking' | 'speaking' | 'paused' | 'error';

interface RobotAvatarStageProps {
  phase: AvatarPhase;
  micVolume: number;
  speakLang: string;
  onTap: () => void;
  ariaLabel: string;
}

const BAR_COUNT = 32;
const BAR_ANGLES = Array.from({ length: BAR_COUNT }, (_, i) => (i / BAR_COUNT) * 360);

export const RobotAvatarStage: React.FC<RobotAvatarStageProps> = ({
  phase,
  micVolume,
  speakLang,
  onTap,
  ariaLabel,
}) => {
  const [frameState, setFrameState] = useState({
    amp: 0,
    time: 0,
    ringAngle: 0,
    blink: false,
    syllable: 0,
  });

  const phaseRef = useRef(phase);
  const micRef = useRef(micVolume);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    micRef.current = micVolume;
  }, [micVolume]);

  useEffect(() => {
    let rafId = 0;
    let smoothAmp = 0;
    let ringAngle = 0;
    let lastNow = performance.now();
    let nextBlinkAt = performance.now() + 2800;
    let blinkUntil = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      const p = phaseRef.current;

      let target = 0;
      if (p === 'speaking') {
        const real = getActiveSpeechLevel();
        target = real > 0.03 ? real : 0.14 + Math.abs(Math.sin(now * 0.009)) * 0.24;
      } else if (p === 'listening') {
        target = Math.max(0.04, micRef.current);
      } else if (p === 'thinking') {
        target = 0.14 + Math.abs(Math.sin(now * 0.004)) * 0.16;
      }

      smoothAmp += (target - smoothAmp) * (target > smoothAmp ? 0.42 : 0.22);

      // Rotate the outer speaker vibration ring smoothly during listening/thinking/speaking
      if (p === 'listening') {
        ringAngle = (ringAngle + dt * 26) % 360;
      } else if (p === 'thinking') {
        ringAngle = (ringAngle + dt * 42) % 360;
      } else if (p === 'speaking') {
        ringAngle = (ringAngle + dt * 16) % 360;
      }

      // Gentle blink behind the eyeglasses
      if (now >= nextBlinkAt) {
        blinkUntil = now + 125;
        nextBlinkAt = now + 3400 + Math.random() * 2400;
      }
      const blinking = now < blinkUntil && p !== 'paused';

      // Distinct articulation cadence: Urdu (rounder deeper vowels) vs English (wider crisp horizontal syllables)
      const syllable = Math.sin(now * (p === 'speaking' ? 0.017 : 0.005)) * 0.5 + 0.5;

      setFrameState({
        amp: smoothAmp,
        time: now / 1000,
        ringAngle,
        blink: blinking,
        syllable,
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const { amp, time, ringAngle, blink, syllable } = frameState;
  const isUrduLike = speakLang.startsWith('ur') || speakLang.startsWith('ps');

  // Mouth ONLY opens and moves while actively speaking — completely calm & closed otherwise
  const mouthOpenPx =
    phase === 'speaking'
      ? isUrduLike
        ? 3.5 + amp * (10.5 + syllable * 5.5) // rounded vertical vowels for Urdu/Pashto
        : 2.5 + amp * (6.8 + syllable * 3.8) // crisper narrower bars for English
      : 0;

  const mouthWidthPct =
    phase === 'speaking'
      ? isUrduLike
        ? 10.5 + (1 - syllable) * 4.2 + amp * 2 // rounded Urdu lip shape
        : 14 + syllable * 5.2 + amp * 3 // wider articulate English lip shape
      : 11;

  const ringGlowColor =
    phase === 'speaking'
      ? 'rgba(56, 189, 248, 0.72)'
      : phase === 'thinking'
        ? 'rgba(129, 140, 248, 0.55)'
        : phase === 'listening'
          ? 'rgba(34, 211, 238, 0.65)'
          : phase === 'error'
            ? 'rgba(244, 63, 94, 0.55)'
            : 'rgba(100, 116, 139, 0.35)';

  return (
    <div className="relative flex h-[276px] w-[276px] sm:h-[304px] sm:w-[304px] items-center justify-center select-none">
      {/* Soft Ambient Glow */}
      <div
        className="pointer-events-none absolute h-60 w-60 sm:h-68 sm:w-68 rounded-full blur-3xl transition-colors duration-300"
        style={{
          background:
            phase === 'speaking'
              ? 'radial-gradient(circle, rgba(56,189,248,0.4) 0%, transparent 72%)'
              : phase === 'thinking'
                ? 'radial-gradient(circle, rgba(99,102,241,0.34) 0%, transparent 72%)'
                : phase === 'listening'
                  ? 'radial-gradient(circle, rgba(34,211,238,0.34) 0%, transparent 72%)'
                  : 'radial-gradient(circle, rgba(71,85,105,0.2) 0%, transparent 70%)',
        }}
      />

      {/* Outer Rotating Speaker-Vibration Ring (only active outside paused) */}
      <div
        className="pointer-events-none absolute flex h-[264px] w-[264px] sm:h-[290px] sm:w-[290px] items-center justify-center will-change-transform"
        style={{ transform: `rotate(${ringAngle.toFixed(1)}deg)` }}
      >
        {BAR_ANGLES.map((deg, idx) => {
          const wave = Math.sin(time * (phase === 'speaking' ? 9 : 4.2) + idx * 0.62) * 0.5 + 0.5;
          const barLen =
            phase === 'paused'
              ? 4
              : phase === 'speaking'
                ? 5 + wave * amp * 22
                : phase === 'listening'
                  ? 5 + wave * (0.25 + micVolume) * 18
                  : 5 + wave * 10;
          return (
            <span
              key={deg}
              className="absolute rounded-full"
              style={{
                width: '3px',
                height: `${barLen}px`,
                background:
                  phase === 'error'
                    ? '#fb7185'
                    : phase === 'thinking'
                      ? 'linear-gradient(to top, rgba(99,102,241,0.35), #a5b4fc)'
                      : 'linear-gradient(to top, rgba(56,189,248,0.35), #e0f2fe)',
                boxShadow: amp > 0.2 ? `0 0 8px ${ringGlowColor}` : 'none',
                transform: `rotate(${deg}deg) translateY(-${118 + barLen / 2}px)`,
                transformOrigin: 'center center',
              }}
            />
          );
        })}
      </div>

      {/* Stationary Centered Circular 3D Robot Viewport (no wobbling, no hands) */}
      <button
        type="button"
        onClick={onTap}
        aria-label={ariaLabel}
        className="relative z-10 h-[218px] w-[218px] sm:h-[240px] sm:w-[240px] overflow-hidden rounded-full bg-[#071022] ring-2 transition-shadow duration-200 focus:outline-none cursor-pointer"
        style={{
          boxShadow: `0 0 40px -8px ${ringGlowColor}, inset 0 0 20px rgba(56,189,248,0.18)`,
          borderColor: ringGlowColor,
        }}
      >
        <div className="relative h-full w-full">
          <img
            src="./robot-avatar.jpg"
            alt="OFF.Ai 3D Robot Avatar"
            draggable={false}
            className="h-full w-full object-cover object-[50%_28%]"
          />

          {/* Natural Blink Shutters Behind Eyeglasses */}
          {blink && (
            <>
              <span
                className="pointer-events-none absolute rounded-full bg-[#cfd7e0]/90"
                style={{ left: '35.5%', top: '39.5%', width: '9.5%', height: '4.5%' }}
              />
              <span
                className="pointer-events-none absolute rounded-full bg-[#cfd7e0]/90"
                style={{ left: '55.5%', top: '39.5%', width: '9.5%', height: '4.5%' }}
              />
            </>
          )}

          {/* Subtle Eye LED Glow */}
          {!blink && (
            <>
              <span
                className="pointer-events-none absolute rounded-full blur-[3px]"
                style={{
                  left: '37.2%',
                  top: '40.5%',
                  width: '6%',
                  height: '3.2%',
                  backgroundColor:
                    phase === 'error'
                      ? 'rgba(251,113,133,0.7)'
                      : 'rgba(125,211,252,0.52)',
                  opacity: phase === 'paused' ? 0.15 : phase === 'speaking' ? 0.65 + amp * 0.35 : 0.4,
                }}
              />
              <span
                className="pointer-events-none absolute rounded-full blur-[3px]"
                style={{
                  left: '57.2%',
                  top: '40.5%',
                  width: '6%',
                  height: '3.2%',
                  backgroundColor:
                    phase === 'error'
                      ? 'rgba(251,113,133,0.7)'
                      : 'rgba(125,211,252,0.52)',
                  opacity: phase === 'paused' ? 0.15 : phase === 'speaking' ? 0.65 + amp * 0.35 : 0.4,
                }}
              />
            </>
          )}

          {/* Lip-Sync Mouth Overlay — ONLY active while speaking */}
          {phase === 'speaking' && (
            <div
              className="pointer-events-none absolute flex items-center justify-center rounded-full"
              style={{
                left: '50%',
                top: '59.2%',
                width: `${mouthWidthPct}%`,
                height: `${Math.max(3, mouthOpenPx)}px`,
                transform: 'translate(-50%, -50%)',
                background: isUrduLike
                  ? 'linear-gradient(180deg, #07192f 0%, #0284c7 52%, #08203c 100%)'
                  : 'linear-gradient(180deg, #061326 0%, #38bdf8 50%, #08203c 100%)',
                boxShadow: `0 0 ${8 + amp * 12}px rgba(56,189,248,0.8), inset 0 0 5px rgba(224,242,254,0.8)`,
                border: '1px solid rgba(186,230,253,0.85)',
              }}
            >
              <div className="flex h-full w-full items-center justify-evenly px-1">
                {(isUrduLike ? [0, 1, 2] : [0, 1, 2, 3, 4]).map((bar, idx, arr) => {
                  const mid = (arr.length - 1) / 2;
                  const dist = Math.abs(idx - mid) / Math.max(1, mid);
                  const factor = 1 - dist * 0.42;
                  const h = Math.max(
                    2,
                    mouthOpenPx * factor * (0.58 + 0.42 * Math.abs(Math.sin(time * (isUrduLike ? 13 : 18) + bar)))
                  );
                  return (
                    <span
                      key={bar}
                      className="rounded-full bg-sky-100"
                      style={{
                        width: isUrduLike ? '3.5px' : '2.4px',
                        height: `${Math.min(mouthOpenPx - 1, h)}px`,
                        opacity: 0.94,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            boxShadow: 'inset 0 -20px 30px -12px rgba(4, 10, 22, 0.85)',
          }}
        />
      </button>
    </div>
  );
};
