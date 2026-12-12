"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { AvatarConfig } from "@/lib/avatar";

const AvatarProvador = dynamic(() => import("./AvatarProvador"), {
  ssr: false,
  loading: () => <div className="det-avatar" />,
});

export default function Galeria({
  fotos,
  nome,
  avatar,
}: {
  fotos: string[];
  nome: string;
  avatar?: AvatarConfig | null;
}) {
  const temAvatar = !!avatar;
  const desl = temAvatar ? 1 : 0;
  // slot 0 = avatar (quando existe); depois vêm as fotos
  const [slot, setSlot] = useState(0);
  const noAvatar = temAvatar && slot === 0;
  const foto = fotos[slot - desl];

  if (!temAvatar && fotos.length === 0) {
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
        {temAvatar && (
          <button
            type="button"
            className={`det-thumb det-thumb-av ${slot === 0 ? "on" : ""}`}
            onClick={() => setSlot(0)}
            onMouseEnter={() => setSlot(0)}
            aria-label="Ver no avatar"
          >
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="14" r="5.5" />
              <path d="M8 34c0-7 5-11 12-11s12 4 12 11" />
            </svg>
            <span>360°</span>
          </button>
        )}
        {fotos.map((f, k) => (
          <button
            key={f}
            type="button"
            className={`det-thumb ${k + desl === slot ? "on" : ""}`}
            onClick={() => setSlot(k + desl)}
            onMouseEnter={() => setSlot(k + desl)}
            aria-label={`Ver foto ${k + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f} alt="" />
          </button>
        ))}
      </div>

      <div className="det-stage">
        {avatar && (
          <div style={{ display: noAvatar ? "contents" : "none" }}>
            <AvatarProvador config={avatar} ativo={noAvatar} />
          </div>
        )}
        {!noAvatar && foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt={`${nome} — foto ${slot - desl + 1}`} className="det-img" />
        )}
      </div>
    </div>
  );
}