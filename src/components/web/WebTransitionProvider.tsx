"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useApp } from "@/components/providers/AppProvider";

type WebTransitionStyle = "full" | "card" | "document" | "download";

interface WebTransitionContextValue {
  isTransitioning: boolean;
  triggerWebNavigate: (
    href: string,
    options?: { direction?: "forward" | "back"; style?: WebTransitionStyle; originX?: number; originY?: number }
  ) => void;
  triggerWebPulse: (label?: string, style?: WebTransitionStyle) => void;
}

const WebTransitionContext = createContext<WebTransitionContextValue>({
  isTransitioning: false,
  triggerWebNavigate: () => {},
  triggerWebPulse: () => {},
});

export function WebTransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { preferences } = useApp();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [pulseLabel, setPulseLabel] = useState<string | null>(null);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [style, setStyle] = useState<WebTransitionStyle>("full");
  const [systemReduced, setSystemReduced] = useState(false);
  const [cursorTrail, setCursorTrail] = useState<{ x: number; y: number } | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const gloveRef = useRef<HTMLDivElement>(null);
  const strandMainRef = useRef<SVGPathElement>(null);
  const strandA = useRef<SVGPathElement>(null);
  const strandB = useRef<SVGPathElement>(null);
  const webNodeRef = useRef<SVGGElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSystemReduced(mq.matches);
    const listener = (e: MediaQueryListEvent) => setSystemReduced(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  // Optional subtle web-thread desktop cursor
  useEffect(() => {
    if (!preferences.webCursorEnabled || !preferences.cinematicAnimations || systemReduced) {
      setCursorTrail(null);
      return;
    }
    const onMove = (e: MouseEvent) => {
      setCursorTrail({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [preferences.webCursorEnabled, preferences.cinematicAnimations, systemReduced]);

  const animateWebShot = useCallback(
    (onMidpoint: () => void, opts?: { direction?: "forward" | "back"; style?: WebTransitionStyle }) => {
      const dir = opts?.direction || "forward";
      const s = opts?.style || "full";

      if (!preferences.cinematicAnimations || systemReduced) {
        onMidpoint();
        return;
      }

      setDirection(dir);
      setStyle(s);
      setIsTransitioning(true);

      requestAnimationFrame(() => {
        const tl = gsap.timeline({
          onComplete: () => {
            setIsTransitioning(false);
            setPulseLabel(null);
          },
        });

        const strands = [strandMainRef.current, strandA.current, strandB.current].filter(
          Boolean
        ) as SVGPathElement[];

        strands.forEach((p) => {
          const len = p.getTotalLength ? p.getTotalLength() : 1600;
          gsap.set(p, { strokeDasharray: len, strokeDashoffset: len, opacity: 1 });
        });

        gsap.set(overlayRef.current, { opacity: 1, pointerEvents: "auto" });
        gsap.set(webNodeRef.current, { scale: 0, opacity: 0, transformOrigin: "center" });
        gsap.set(gloveRef.current, {
          x: dir === "forward" ? -120 : 120,
          y: 120,
          rotation: dir === "forward" ? -16 : 16,
          opacity: 0,
          scale: 0.9,
        });
        gsap.set(sheetRef.current, {
          x: dir === "forward" ? "105%" : "-105%",
          skewX: dir === "forward" ? -4 : 4,
          opacity: 0.95,
        });

        // 1. Glove enters with recoil poise
        tl.to(gloveRef.current, {
          x: 0,
          y: 0,
          rotation: 0,
          opacity: 1,
          scale: 1,
          duration: 0.16,
          ease: "power3.out",
        });

        // 2. Shoot ivory silk web strands across the viewport
        tl.to(
          strands,
          {
            strokeDashoffset: 0,
            duration: 0.18,
            ease: "power4.out",
            stagger: 0.025,
          },
          "-=0.05"
        );

        // 3. Anchor silk web node bursts onto upcoming page edge
        tl.to(
          webNodeRef.current,
          {
            scale: 1,
            opacity: 1,
            duration: 0.11,
            ease: "back.out(2.2)",
          },
          "-=0.04"
        );

        // 4. Web tightens and physically pulls next page sheet into viewport (~780ms total)
        tl.to(
          sheetRef.current,
          {
            x: "0%",
            skewX: 0,
            duration: 0.28,
            ease: "elastic.out(0.8, 0.72)",
            onStart: () => {
              onMidpoint();
            },
          },
          "-=0.02"
        );

        // 5. Glove pulls back slightly under web tension
        tl.to(
          gloveRef.current,
          {
            x: dir === "forward" ? -42 : 42,
            y: 34,
            duration: 0.16,
            ease: "power2.out",
          },
          "<"
        );

        // 6. Retract web & fade overlay smoothly
        tl.to(strands, { opacity: 0, duration: 0.14, ease: "power2.in" });
        tl.to(webNodeRef.current, { opacity: 0, scale: 1.4, duration: 0.12 }, "<");
        tl.to(gloveRef.current, { opacity: 0, y: 120, duration: 0.18, ease: "power2.in" }, "<");
        tl.to(overlayRef.current, { opacity: 0, duration: 0.18, ease: "power2.out" }, "-=0.08");
      });
    },
    [preferences.cinematicAnimations, systemReduced]
  );

  const triggerWebNavigate = useCallback(
    (
      href: string,
      options?: { direction?: "forward" | "back"; style?: WebTransitionStyle; originX?: number; originY?: number }
    ) => {
      if (!preferences.cinematicAnimations || systemReduced) {
        router.push(href);
        return;
      }
      animateWebShot(() => {
        router.push(href);
      }, options);
    },
    [animateWebShot, preferences.cinematicAnimations, router, systemReduced]
  );

  const triggerWebPulse = useCallback(
    (label?: string, pulseStyle: WebTransitionStyle = "download") => {
      if (!preferences.cinematicAnimations || systemReduced) return;
      setPulseLabel(label || "Silk Transfer");
      animateWebShot(() => {}, { direction: "forward", style: pulseStyle });
    },
    [animateWebShot, preferences.cinematicAnimations, systemReduced]
  );

  const gloveSrc = preferences.customGloveArtDataUrl || "/assets/webshooter-glove.jpg";

  return (
    <WebTransitionContext.Provider
      value={{ isTransitioning, triggerWebNavigate, triggerWebPulse }}
    >
      {children}

      {/* Optional Interactive Web-Thread Cursor Effect */}
      {cursorTrail && (
        <svg
          className="pointer-events-none fixed inset-0 z-40 h-screen w-screen"
          aria-hidden="true"
        >
          <line
            x1={0}
            y1={typeof window !== "undefined" ? window.innerHeight : 800}
            x2={cursorTrail.x}
            y2={cursorTrail.y}
            stroke="#FFF0DC"
            strokeOpacity="0.09"
            strokeWidth="1"
          />
          <circle
            cx={cursorTrail.x}
            cy={cursorTrail.y}
            r="5"
            fill="none"
            stroke="#E8D5B7"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
        </svg>
      )}

      {/* Signature Web-Shooting Transition Stage */}
      <div
        ref={overlayRef}
        aria-hidden="true"
        className={`fixed inset-0 z-[100] overflow-hidden ${
          isTransitioning ? "block" : "hidden pointer-events-none"
        }`}
        style={{ background: "rgba(29, 2, 6, 0.35)", backdropFilter: "blur(3px)" }}
      >
        {/* Incoming velvet sheet physically pulled by the silk web */}
        <div
          ref={sheetRef}
          className="absolute inset-0 leather-surface border-l border-ivory-200/35 shadow-[0_0_90px_rgba(12,0,2,0.9)] flex items-center justify-center"
        >
          {pulseLabel && (
            <div className="px-6 py-3 rounded-full border border-ivory-200/30 bg-burgundy-950/75 text-ivory-200 font-display tracking-[0.18em] uppercase text-sm">
              {pulseLabel}
            </div>
          )}
        </div>

        {/* High-tension Ivory Spider Silk Web SVG */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full pointer-events-none"
        >
          <defs>
            <filter id="silkGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g filter="url(#silkGlow)">
            <path
              ref={strandMainRef}
              d={
                direction === "forward"
                  ? "M 185 735 Q 690 430 1320 190"
                  : "M 1255 735 Q 750 430 120 190"
              }
              stroke="#FFF0DC"
              strokeWidth={style === "download" ? 2.5 : 4.5}
              strokeLinecap="round"
              fill="none"
            />
            <path
              ref={strandA}
              d={
                direction === "forward"
                  ? "M 185 735 Q 740 500 1335 280"
                  : "M 1255 735 Q 700 500 105 280"
              }
              stroke="#E8D5B7"
              strokeWidth="2"
              strokeOpacity="0.85"
              strokeLinecap="round"
              fill="none"
            />
            <path
              ref={strandB}
              d={
                direction === "forward"
                  ? "M 185 735 Q 640 385 1250 110"
                  : "M 1255 735 Q 800 385 190 110"
              }
              stroke="#FFF0DC"
              strokeWidth="1.6"
              strokeOpacity="0.72"
              strokeLinecap="round"
              fill="none"
            />
            {/* Radial Anchor Web Burst */}
            <g
              ref={webNodeRef}
              transform={direction === "forward" ? "translate(1320 190)" : "translate(120 190)"}
              stroke="#FFF0DC"
              strokeOpacity="0.88"
              strokeWidth="1.5"
              fill="none"
            >
              <circle r="18" />
              <circle r="38" strokeOpacity="0.55" />
              <circle r="64" strokeOpacity="0.32" />
              <line x1="-80" y1="0" x2="80" y2="0" />
              <line x1="0" y1="-80" x2="0" y2="80" />
              <line x1="-58" y1="-58" x2="58" y2="58" />
              <line x1="58" y1="-58" x2="-58" y2="58" />
            </g>
          </g>
        </svg>

        {/* Animated Crimson Web-Shooter Glove Artwork */}
        <div
          ref={gloveRef}
          className={`absolute bottom-[-24px] w-[340px] md:w-[440px] pointer-events-none select-none ${
            direction === "forward" ? "left-[-24px]" : "right-[-24px] scale-x-[-1]"
          }`}
        >
          <img
            src={gloveSrc}
            alt=""
            className="w-full h-auto object-contain rounded-tr-3xl mix-blend-lighten opacity-95 drop-shadow-[0_18px_40px_rgba(0,0,0,0.85)]"
            style={{
              WebkitMaskImage:
                "radial-gradient(ellipse 80% 80% at 38% 60%, black 48%, transparent 98%)",
              maskImage:
                "radial-gradient(ellipse 80% 80% at 38% 60%, black 48%, transparent 98%)",
            }}
          />
        </div>
      </div>
    </WebTransitionContext.Provider>
  );
}

export function useWebTransition() {
  return useContext(WebTransitionContext);
}
