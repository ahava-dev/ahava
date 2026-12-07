"use client";

import { useEffect, useRef, useState } from "react";

const INFINITY =
  "M485 425C540 360 600 300 685 300C775 300 810 360 810 425C810 490 775 550 685 550C600 550 540 490 485 425C430 360 370 300 285 300C195 300 160 360 160 425C160 490 195 550 285 550C370 550 430 490 485 425Z";

const WHATSAPP =
  "https://wa.me/5511970882495?text=" +
  encodeURIComponent("Oi! Quero pensar no meu ponto com a Ahava.");

export default function Closing() {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} className={`close${on ? " on" : ""}`} aria-label="Contato">
      <svg
        className="close-symbol"
        viewBox="70 240 860 370"
        role="img"
        aria-label="Símbolo do infinito da Ahava"
      >
        <defs>
          <mask id="closeReveal" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
            <path
              className="close-thread"
              d={INFINITY}
              pathLength={1}
              fill="none"
              stroke="#fff"
              strokeWidth="110"
              strokeLinecap="round"
              strokeDasharray="1 2"
            />
          </mask>
          <clipPath id="closeTop">
            <rect x="0" y="0" width="1000" height="610" />
          </clipPath>
        </defs>
        <image
          href="/logo/ahava-logo.png"
          width="1000"
          height="1000"
          clipPath="url(#closeTop)"
          mask="url(#closeReveal)"
        />
      </svg>

      <h2 className="close-title">Vamos pensar no seu ponto?</h2>

      <svg className="close-arrow" viewBox="0 0 60 120" aria-hidden="true">
        <path
          className="close-arrow-line"
          d="M30 4C14 34 46 62 30 108"
          pathLength={1}
          fill="none"
          stroke="#e0c095"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          className="close-arrow-head"
          d="M18 94L30 110L42 94"
          fill="none"
          stroke="#e0c095"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <a className="close-btn" href={WHATSAPP} target="_blank" rel="noopener noreferrer">
        Chamar no WhatsApp
      </a>
    </section>
  );
}