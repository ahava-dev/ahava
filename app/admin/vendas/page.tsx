import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { brl } from "@/lib/pecas";
import { CATEGORIAS } from "@/lib/categorias";
import { dataBR, hojeSP, type Venda } from "@/lib/vendas";
import Sair from "../Sair";
import AdminNav from "../AdminNav";
import BotaoApagarVenda from "./BotaoApagarVenda";

export default function VendasPage() {
  return (
    <Suspense fallback={<div className="pg-loading" />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = (claims?.claims?.email as string | undefined) ?? "";
  const { data } = await supabase
    .from("vendas")
    .select("*, pecas(fotos, slug, categoria)")
    .order("data_venda", { ascending: false })
    .order("created_at", { ascending: false });
  type VendaComPeca = Venda & {
    categoria?: string | null;
    pecas: { fotos: string[] | null; slug: string; categoria: string } | null;
  };
  const vendas = (data ?? []) as unknown as VendaComPeca[];

  const mes = hojeSP().slice(0, 7);
  const doMes = vendas.filter((v) => v.data_venda.startsWith(mes));
  const soma = (l: Venda[]) => l.reduce((t, v) => t + Number(v.valor), 0);

  return (
    <main className="pg">
      <header className="pg-top ad-top">
        <AdminNav ativo="vendas" />
        <span className="ad-user">
          {email} <Sair />
        </span>
      </header>

      <section className="pg-head ad-head">
        <div>
          <h1 className="pg-title">Vendas</h1>
          <span className="cat-rule" aria-hidden="true" />
          <p className="pg-sub">
            Neste mês: {brl(soma(doMes))} ({doMes.length}) · Total: {brl(soma(vendas))} ({vendas.length})
          </p>
        </div>
        <Link href="/admin/vendas/nova" className="close-btn">Registrar venda</Link>
      </section>

      {vendas.length === 0 ? (
        <p className="pg-empty">Nenhuma venda registrada ainda.</p>
      ) : (
        <ul className="ad-lista">
          {vendas.map((v) => (
            <li key={v.id} className="ad-item">
              <div
                className="ad-thumb"
                style={v.pecas?.fotos?.[0] ? { backgroundImage: `url(${v.pecas.fotos[0]})` } : undefined}
              />
              <div className="ad-item-info">
                <span className="ad-item-cat">
                  {CATEGORIAS.find((c) => c.slug === (v.categoria ?? v.pecas?.categoria))?.nome ?? "Peça removida"}
                </span>
                <span className="ad-item-nome">{v.peca_nome}</span>
                <span className="ad-item-sub">
                  {dataBR(v.data_venda)} · {v.cliente_nome}
                  {v.cliente_telefone ? ` (${v.cliente_telefone})` : ""} · {v.forma_pagamento}
                </span>
                {v.observacao && <span className="ad-item-sub">{v.observacao}</span>}
              </div>
              <span className="ad-valor">{brl(Number(v.valor))}</span>
              <div className="ad-item-acoes">
                {v.pecas && (
                  <Link className="ad-link" href={`/${v.pecas.categoria}/${v.pecas.slug}`}>Ver peça</Link>
                )}
                <BotaoApagarVenda id={v.id} pecaId={v.peca_id} nome={v.peca_nome} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}