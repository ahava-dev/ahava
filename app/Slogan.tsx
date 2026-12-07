"use client";

import { useEffect, useRef } from "react";

export default function Slogan() {
  const trackRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const text = textRef.current;
    if (!track || !text) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;

    const update = () => {
      raf = 0;
      if (reduce) {
        text.style.setProperty("--p", "1");
        return;
      }
      const rect = track.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      const raw = distance > 0 ? -rect.top / distance : 0;
      const p = Math.min(1, Math.max(0, raw / 0.85));
      text.style.setProperty("--p", p.toFixed(4));
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={trackRef} className="slogan-track">
      <div className="slogan">
        <h2 ref={textRef}>
          Todo infinito começa num <span className="slogan-mark">ponto</span>.
        </h2>
      </div>
    </section>
  );
}