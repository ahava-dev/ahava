import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIAS } from "@/lib/categorias";
import { brl, listarPecas } from "@/lib/pecas";

export function generateStaticParams() {
  return CATEGORIAS.map((c) => ({ categoria: c.slug }));
}

export default function CategoriaPage({ params }: { params: Promise<{ categoria: string }> }) {
  return (
    <Suspense fallback={<div className="pg-loading" />}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: { params: Promise<{ categoria: string }> }) {
  const { categoria } = await params;
  const cat = CATEGORIAS.find((c) => c.slug === categoria);
  if (!cat) notFound();
  const pecas = await listarPecas(cat.slug);

  return (
    <main className="pg">
      <header className="pg-top">
        <Link href="/" className="pg-back">← Ahava</Link>
      </header>

      <section className="pg-head">
        <h1 className="pg-title">{cat.nome}</h1>
        <span className="cat-rule" aria-hidden="true" />
        <p className="pg-sub">{cat.texto}</p>
      </section>

      {pecas.length === 0 ? (
        <p className="pg-empty">Em breve, novas peças nesta categoria.</p>
      ) : (
        <ul className="pg-grid">
          {pecas.map((p) => (
            <li key={p.id}>
              <Link href={`/${cat.slug}/${p.slug}`} className="card">
                <div
                  className="card-photo"
                  style={p.fotos[0] ? { backgroundImage: `url(${p.fotos[0]})` } : undefined}
                >
                  {!p.fotos[0] && <span className="card-soon">Foto em breve</span>}
                  {p.status === "vendida" && <span className="card-tag">Vendida</span>}
                </div>
                <h2 className="card-name">{p.nome}</h2>
                <span className="card-price">{brl(p.preco)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}