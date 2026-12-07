"use client";

import { useEffect, useRef } from "react";

const MIN_X = 0.8;
const MAX_X = 0.95;
const STEP_MIN = 380;
const STEP_RANGE = 200;
const STUB = 60;
const LAG = 0.3;
const EXIT_X = 685;
const EXIT_Y = 550;
const WORD: [number, number][] = [
  [800, 586],
  [935, 650],
];
const VB = { x: 70, y: 240, w: 860, h: 580 };

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function ScrollThread() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const arrowRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const path = pathRef.current;
    const arrow = arrowRef.current;
    if (!svg || !path || !arrow) return;
    const main = svg.parentElement as HTMLElement;

    let L = 0;
    let H = 0;
    let sy = 0;
    let lens: number[] = [];
    let ys: number[] = [];
    let cur = 0;
    let target = 0;
    let raf = 0;
    let ready = false;
    let speed = 0.05;

    const compute = () => {
      if (!ys.length) return 0;
      const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const s = Math.min(maxS, Math.max(0, window.scrollY));
      const tipY = sy + STUB + (H - window.innerHeight * LAG - sy - STUB) * (s / maxS);
      let lo = 0;
      let hi = ys.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (ys[mid] < tipY) lo = mid + 1;
        else hi = mid;
      }
      if (lo === 0) return lens[0];
      const y0 = ys[lo - 1];
      const y1 = ys[lo];
      const f = y1 > y0 ? (tipY - y0) / (y1 - y0) : 0;
      return lens[lo - 1] + (lens[lo] - lens[lo - 1]) * Math.min(1, Math.max(0, f));
    };

    const apply = () => {
      path.style.strokeDashoffset = String(L - cur);
      const p = path.getPointAtLength(cur);
      const back = cur > 6;
      const q = path.getPointAtLength(back ? cur - 6 : cur + 6);
      const ang =
        (Math.atan2(p.y - q.y, p.x - q.x) * 180) / Math.PI + (back ? 0 : 180);
      arrow.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${ang})`);
    };

    const tick = () => {
      raf = 0;
      const d = target - cur;
      if (Math.abs(d) < 0.5) {
        cur = target;
        speed = 0.14;
      } else cur += d * speed;
      apply();
      if (cur !== target) raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!ready) return;
      target = compute();
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const build = () => {
      const logo = document.querySelector<SVGSVGElement>(".hero-logo");
      if (!logo) return;
      const W = main.clientWidth;
      H = main.offsetHeight;
      const mr = main.getBoundingClientRect();
      const lr = logo.getBoundingClientRect();
      const k = Math.min(lr.width / VB.w, lr.height / VB.h);
      const ox = lr.left - mr.left + (lr.width - VB.w * k) / 2;
      const oy = lr.top - mr.top + (lr.height - VB.h * k) / 2;
      const sx = ox + (EXIT_X - VB.x) * k;
      sy = oy + (EXIT_Y - VB.y) * k;
      const word = WORD.map(([wx, wy]) => ({
        x: ox + (wx - VB.x) * k,
        y: oy + (wy - VB.y) * k,
      }));

      const rand = rng(11);
      const pts = [{ x: sx, y: sy }, ...word];
      let y = word[word.length - 1].y;
      let i = 0;
      while (y < H - STEP_MIN) {
        y += STEP_MIN + rand() * STEP_RANGE;
        if (y >= H) break;
        const r = rand();
        const t = i % 2 === 0 ? 0.55 + 0.45 * r : 0.45 * r;
        pts.push({ x: W * (MIN_X + (MAX_X - MIN_X) * t), y });
        i++;
      }
      pts.push({ x: W * (MIN_X + (MAX_X - MIN_X) * (i % 2 === 0 ? 0.7 : 0.3)), y: H });

      let d = `M${pts[0].x} ${pts[0].y}`;
      for (let j = 0; j < pts.length - 1; j++) {
        const p0 = pts[Math.max(0, j - 1)];
        const p1 = pts[j];
        const p2 = pts[j + 1];
        const p3 = pts[Math.min(pts.length - 1, j + 2)];
        d += `C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
      }

      svg.setAttribute("width", String(W));
      svg.setAttribute("height", String(H));
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      path.setAttribute("d", d);
      L = path.getTotalLength();
      path.style.strokeDasharray = String(L);

      lens = [];
      ys = [];
      let maxY = -Infinity;
      const N = 500;
      for (let n = 0; n <= N; n++) {
        const l = (L * n) / N;
        const p = path.getPointAtLength(l);
        maxY = Math.max(maxY, p.y);
        lens.push(l);
        ys.push(maxY);
      }

      target = ready ? compute() : 0;
      cur = target;
      apply();
    };

    build();
    const timer = window.setTimeout(() => {
      ready = true;
      svg.style.opacity = "1";
      kick();
    }, 2800);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", build);
    const ro = new ResizeObserver(build);
    ro.observe(document.body);

    return () => {
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", build);
      ro.disconnect();
      window.clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <svg ref={svgRef} className="thread-svg" aria-hidden="true" style={{ opacity: 0 }}>
      <path
        ref={pathRef}
        fill="none"
        stroke="#e0c095"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <g ref={arrowRef}>
        <path
          d="M-12 -9L1 0L-12 9"
          fill="none"
          stroke="#e0c095"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}