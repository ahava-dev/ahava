import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIAS } from "@/lib/categorias";
import { brl, type Peca } from "@/lib/pecas";
import Sair from "../../Sair";
import AdminNav from "../../AdminNav";
import BotaoApagar from "../../BotaoApagar";

type P = Promise<{ categoria: string }>;

export default function CategoriaAdmin({ params }: { params: P }) {
  return (
    <Suspense fallback={<div className="pg-loading" />}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: { params: P }) {
  await connection();
  const { categoria } = await params;
  const cat = CATEGORIAS.find((c) => c.slug === categoria);
  if (!cat) notFound();

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = (claims?.claims?.email as string | undefined) ?? "";
  const { data } = await supabase
    .from("pecas")
    .select("*")
    .eq("categoria", cat.slug)
    .order("created_at", { ascending: false });
  const pecas = (data ?? []) as Peca[];

  return (
    <main className="pg">
      <header className="pg-top ad-top">
        <AdminNav ativo="anuncios" />
        <span className="ad-user">
          {email} <Sair />
        </span>
      </header>

      <section className="pg-head ad-head">
        <div>
          <Link href="/admin" className="pg-back">← Todas as categorias</Link>
          <h1 className="pg-title ad-cat-titulo">{cat.nome}</h1>
          <span className="cat-rule" aria-hidden="true" />
          <p className="pg-sub">
            {pecas.length} {pecas.length === 1 ? "peça cadastrada" : "peças cadastradas"}
          </p>
        </div>
        <Link href={`/admin/anuncios/${cat.slug}/nova`} className="close-btn">Novo anúncio</Link>
      </section>

      {pecas.length === 0 ? (
        <p className="pg-empty">Nenhuma peça em {cat.nome.toLowerCase()} ainda.</p>
      ) : (
        <ul className="ad-lista">
          {pecas.map((p) => (
            <li key={p.id} className="ad-item">
              <div
                className="ad-thumb"
                style={p.fotos[0] ? { backgroundImage: `url(${p.fotos[0]})` } : undefined}
              />
              <div className="ad-item-info">
                <span className="ad-item-nome">{p.nome}</span>
                <span className="ad-item-sub">
                  {brl(p.preco)} · {p.status === "vendida" ? "Vendida" : "Disponível"} · {p.fotos.length} {p.fotos.length === 1 ? "foto" : "fotos"}
                </span>
              </div>
              <div className="ad-item-acoes">
                <Link href={`/${p.categoria}/${p.slug}`} className="ad-link" target="_blank">Ver no site</Link>
                <Link href={`/admin/pecas/${p.id}`} className="ad-link">Editar</Link>
                <BotaoApagar id={p.id} nome={p.nome} fotos={p.fotos} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}