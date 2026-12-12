"use client";

import { useState } from "react";

export default function Galeria({ fotos, nome }: { fotos: string[]; nome: string }) {
  const [i, setI] = useState(0);

  if (fotos.length === 0) {
    return (
      <div className="det-photos">
        <div className="card-photo det-ph">
          <span className="card-soon">Foto em breve</span>
        </div>
      </div>
    );
  }

  return (
    <div className="det-photos">
      <div className="det-thumbs">
        {fotos.map((f, k) => (
          <button
            key={f}
            type="button"
            className={`det-thumb ${k === i ? "on" : ""}`}
            onClick={() => setI(k)}
            onMouseEnter={() => setI(k)}
            aria-label={`Ver foto ${k + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f} alt="" />
          </button>
        ))}
      </div>

      <div className="det-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fotos[i]} alt={`${nome} — foto ${i + 1}`} className="det-img" />
      </div>
    </div>
  );
}