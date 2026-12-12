import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIAS } from "@/lib/categorias";
import Sair from "./Sair";
import AdminNav from "./AdminNav";

export default function AdminHome() {
  return (
    <Suspense fallback={<div className="pg-loading" />}>
      <Painel />
    </Suspense>
  );
}

async function Painel() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = (claims?.claims?.email as string | undefined) ?? "";
  const { data } = await supabase.from("pecas").select("categoria, status");
  const pecas = data ?? [];

  return (
    <main className="pg">
      <header className="pg-top ad-top">
        <AdminNav ativo="anuncios" />
        <span className="ad-user">
          {email} <Sair />
        </span>
      </header>

      <section className="pg-head">
        <h1 className="pg-title">Anúncios</h1>
        <span className="cat-rule" aria-hidden="true" />
        <p className="pg-sub">Escolhe a categoria pra ver e editar as peças.</p>
      </section>

      <ul className="ad-cats">
        {CATEGORIAS.map((c) => {
          const lista = pecas.filter((p) => p.categoria === c.slug);
          const vendidas = lista.filter((p) => p.status === "vendida").length;
          return (
            <li key={c.slug}>
              <Link href={`/admin/anuncios/${c.slug}`} className="ad-cat">
                <span className="ad-cat-nome">{c.nome}</span>
                <span className="ad-cat-info">
                  {lista.length} {lista.length === 1 ? "peça" : "peças"} · {lista.length - vendidas} disponíveis · {vendidas} vendidas
                </span>
                <span className="ad-link">Abrir</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}