"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { CATEGORIAS } from "@/lib/categorias";
import { FORMAS } from "@/lib/vendas";

type PecaOpcao = { id: string; nome: string; categoria: string; preco: number | null; fotos: string[] | null };

export default function VendaForm({ pecas, hoje }: { pecas: PecaOpcao[]; hoje: string }) {
  const router = useRouter();
  const supabase = useRef(createClient()).current;

  const [pecaId, setPecaId] = useState("");
  const [nomeAvulso, setNomeAvulso] = useState("");
  const [categoria, setCategoria] = useState(CATEGORIAS[0].slug);
  const [cliente, setCliente] = useState("");
  const [telefone, setTelefone] = useState("");
  const [valor, setValor] = useState("");
  const [forma, setForma] = useState(FORMAS[0]);
  const [data, setData] = useState(hoje);
  const [obs, setObs] = useState("");
  const [marcar, setMarcar] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const doGrupo = pecas.filter((p) => p.categoria === categoria);
  const escolhida = pecas.find((p) => p.id === pecaId);
  const nomeCategoria = CATEGORIAS.find((c) => c.slug === categoria)?.nome ?? "";

  function escolherCategoria(slug: string) {
    setCategoria(slug);
    setPecaId("");
    setValor("");
  }

  function escolherPeca(id: string) {
    setPecaId(id);
    const p = pecas.find((x) => x.id === id);
    if (p && p.preco != null) setValor(String(p.preco).replace(".", ","));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const peca = pecas.find((x) => x.id === pecaId);
    const nomePeca = peca ? peca.nome : nomeAvulso.trim();
    if (!nomePeca) {
      setErro("Escolhe a peça ou digita o nome dela.");
      return;
    }
    const num = Number(valor.replace(/\./g, "").replace(",", "."));
    if (valor.trim() === "" || Number.isNaN(num)) {
      setErro("Valor inválido. Usa só números, ex: 1200 ou 1200,50.");
      return;
    }
    setSalvando(true);
    const { error } = await supabase.from("vendas").insert({
      peca_id: peca ? peca.id : null,
      peca_nome: nomePeca,
      categoria,
      cliente_nome: cliente.trim(),
      cliente_telefone: telefone.trim() || null,
      valor: num,
      forma_pagamento: forma,
      data_venda: data,
      observacao: obs.trim() || null,
    });
    if (error) {
      setErro("Erro ao salvar: " + error.message);
      setSalvando(false);
      return;
    }
    if (peca && marcar) {
      const { error: e2 } = await supabase.from("pecas").update({ status: "vendida" }).eq("id", peca.id);
      if (e2) {
        setErro("Venda salva, mas não consegui marcar a peça como vendida: " + e2.message);
        setSalvando(false);
        return;
      }
    }
    router.push("/admin/vendas");
    router.refresh();
  }

  return (
    <main className="pg">
      <header className="pg-top ad-top">
        <Link href="/admin/vendas" className="pg-back">← Vendas</Link>
      </header>

      <form className="ad-form" onSubmit={salvar}>
        <h1 className="pg-title ad-h">Registrar venda</h1>
        <span className="cat-rule" aria-hidden="true" />

        <label className="ad-label">
          Categoria
          <select className="ad-input" value={categoria} onChange={(e) => escolherCategoria(e.target.value)}>
            {CATEGORIAS.map((c) => (
              <option key={c.slug} value={c.slug}>{c.nome}</option>
            ))}
          </select>
        </label>

        <div className="ad-label">
          Peça
          <div className="vf-grid">
            {doGrupo.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`vf-opt ${pecaId === p.id ? "on" : ""}`}
                onClick={() => escolherPeca(p.id)}
              >
                <span
                  className="vf-opt-img"
                  style={p.fotos?.[0] ? { backgroundImage: `url(${p.fotos[0]})` } : undefined}
                />
                <span className="vf-opt-nome">{p.nome}</span>
              </button>
            ))}
            <button
              type="button"
              className={`vf-opt ${pecaId === "" ? "on" : ""}`}
              onClick={() => escolherPeca("")}
            >
              <span className="vf-opt-img vf-opt-outra">+</span>
              <span className="vf-opt-nome">Outra peça (não cadastrada)</span>
            </button>
          </div>
        </div>

        {!escolhida && (
          <label className="ad-label">
            Nome da peça
            <input className="ad-input" value={nomeAvulso} onChange={(e) => setNomeAvulso(e.target.value)} />
          </label>
        )}

        <div className="ad-row">
          <label className="ad-label">
            Cliente
            <input className="ad-input" value={cliente} onChange={(e) => setCliente(e.target.value)} required />
          </label>
          <label className="ad-label">
            Telefone / WhatsApp
            <input className="ad-input" inputMode="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
          </label>
        </div>

        <div className="ad-row">
          <label className="ad-label">
            Valor final (R$)
            <input className="ad-input" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} required />
          </label>
          <label className="ad-label">
            Forma de pagamento
            <select className="ad-input" value={forma} onChange={(e) => setForma(e.target.value)}>
              {FORMAS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="ad-label">
          Data da venda
          <input className="ad-input" type="date" value={data} onChange={(e) => setData(e.target.value)} required />
        </label>

        <label className="ad-label">
          Observação
          <textarea className="ad-input ad-area" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} />
        </label>

        {pecaId && (
          <label className="ad-check">
            <input type="checkbox" checked={marcar} onChange={(e) => setMarcar(e.target.checked)} />
            Marcar a peça como &quot;Vendida&quot; no site
          </label>
        )}

        {erro && <p className="ad-erro">{erro}</p>}

        <button className="close-btn ad-btn" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Registrar venda"}
        </button>
      </form>
    </main>
  );
}