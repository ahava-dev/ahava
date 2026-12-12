import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIAS, WHATS } from "@/lib/categorias";
import { brl, buscarPeca } from "@/lib/pecas";
import { avatarDaCategoria } from "@/lib/avatar";
import Galeria from "./Galeria";

type P = Promise<{ categoria: string; slug: string }>;

export default function PecaPage({ params }: { params: P }) {
  return (
    <Suspense fallback={<div className="pg-loading" />}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: { params: P }) {
  const { categoria, slug } = await params;
  const cat = CATEGORIAS.find((c) => c.slug === categoria);
  if (!cat) notFound();
  const p = await buscarPeca(cat.slug, slug);
  if (!p) notFound();

  const vendida = p.status === "vendida";
  const msg = vendida
    ? `Oi! Vi a peça "${p.nome}" da Ahava e queria uma parecida.`
    : `Oi! Tenho interesse na peça "${p.nome}" da Ahava.`;

  return (
    <main className="pg">
      <header className="pg-top">
        <Link href={`/${cat.slug}`} className="pg-back">← {cat.nome}</Link>
      </header>

      <div className="det">
        <Galeria fotos={p.fotos} nome={p.nome} avatar={avatarDaCategoria(cat.slug)} />

        <div className="det-info">
          <span className="cat-index">{cat.nome}</span>
          <h1 className="pg-title det-title">{p.nome}</h1>
          <span className="cat-rule" aria-hidden="true" />
          <p className="det-price">{brl(p.preco)}</p>
          {vendida && <p className="det-sold">Peça exclusiva já vendida.</p>}
          {p.descricao && <p className="cat-text">{p.descricao}</p>}
          {p.medidas && (
            <p className="det-line"><span>Medidas</span>{p.medidas}</p>
          )}
          {p.detalhes && (
            <p className="det-line"><span>Detalhes</span>{p.detalhes}</p>
          )}
          <a
            className="close-btn"
            href={`https://wa.me/${WHATS}?text=${encodeURIComponent(msg)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {vendida ? "Pedir uma parecida" : "Chamar no WhatsApp"}
          </a>
        </div>
      </div>
    </main>
  );
}