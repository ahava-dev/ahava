"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { CATEGORIAS } from "@/lib/categorias";
import { caminhoDaFoto, slugify } from "@/lib/slug";
import type { Peca } from "@/lib/pecas";

async function reduzir(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const max = 1800;
  const r = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * r);
  c.height = Math.round(bmp.height * r);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("falha"))), "image/jpeg", 0.86)
  );
}

export default function PecaForm({
  peca,
  categoriaInicial,
}: {
  peca?: Peca;
  categoriaInicial?: string;
}) {
  const router = useRouter();
  const supabase = useRef(createClient()).current;

  const [categoria, setCategoria] = useState(peca?.categoria ?? categoriaInicial ?? CATEGORIAS[0].slug);
  const [nome, setNome] = useState(peca?.nome ?? "");
  const [slug, setSlug] = useState(peca?.slug ?? "");
  const [slugManual, setSlugManual] = useState(!!peca);
  const [descricao, setDescricao] = useState(peca?.descricao ?? "");
  const [preco, setPreco] = useState(peca?.preco != null ? String(peca.preco).replace(".", ",") : "");
  const [medidas, setMedidas] = useState(peca?.medidas ?? "");
  const [detalhes, setDetalhes] = useState(peca?.detalhes ?? "");
  const [status, setStatus] = useState<"disponivel" | "vendida">(peca?.status ?? "disponivel");
  const [ordem, setOrdem] = useState(String(peca?.ordem ?? 0));
  const [fotos, setFotos] = useState<string[]>(peca?.fotos ?? []);
  const [removidas, setRemovidas] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  function mudarNome(v: string) {
    setNome(v);
    if (!slugManual) setSlug(slugify(v));
  }

  async function enviarFotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErro("");
    setEnviando(true);
    const novas: string[] = [];
    for (const f of Array.from(files)) {
      try {
        const blob = await reduzir(f);
        const caminho = `${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from("pecas")
          .upload(caminho, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        novas.push(supabase.storage.from("pecas").getPublicUrl(caminho).data.publicUrl);
      } catch {
        setErro("Uma das fotos não foi enviada. Tenta de novo.");
      }
    }
    setFotos((a) => [...a, ...novas]);
    setEnviando(false);
  }

  function removerFoto(url: string) {
    setFotos((a) => a.filter((f) => f !== url));
    setRemovidas((a) => [...a, url]);
  }

  function tornarCapa(url: string) {
    setFotos((a) => [url, ...a.filter((f) => f !== url)]);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const slugFinal = slugify(slug || nome);
    if (!nome.trim() || !slugFinal) {
      setErro("Preenche o nome da peça.");
      return;
    }
    const num = preco.trim() === "" ? null : Number(preco.replace(/\./g, "").replace(",", "."));
    if (num !== null && Number.isNaN(num)) {
      setErro("Preço inválido. Usa só números, ex: 1200 ou 1200,50.");
      return;
    }
    setSalvando(true);
    const dados = {
      categoria,
      slug: slugFinal,
      nome: nome.trim(),
      descricao: descricao.trim() || null,
      preco: num,
      medidas: medidas.trim() || null,
      detalhes: detalhes.trim() || null,
      fotos,
      status,
      ordem: Number(ordem) || 0,
    };
    const { error } = peca
      ? await supabase.from("pecas").update(dados).eq("id", peca.id)
      : await supabase.from("pecas").insert(dados);
    if (error) {
      setErro(
        error.code === "23505"
          ? "Já existe um anúncio com esse endereço. Muda o campo \"Endereço\"."
          : "Erro ao salvar: " + error.message
      );
      setSalvando(false);
      return;
    }
    const caminhos = removidas.map(caminhoDaFoto).filter(Boolean) as string[];
    if (caminhos.length) await supabase.storage.from("pecas").remove(caminhos);
    router.push(`/admin/anuncios/${categoria}`);
    router.refresh();
  }

  return (
    <main className="pg">
      <header className="pg-top ad-top">
        <Link href={`/admin/anuncios/${peca?.categoria ?? categoriaInicial ?? CATEGORIAS[0].slug}`} className="pg-back">← Voltar</Link>
      </header>

      <form className="ad-form" onSubmit={salvar}>
        <h1 className="pg-title ad-h">{peca ? "Editar anúncio" : "Novo anúncio"}</h1>
        <span className="cat-rule" aria-hidden="true" />

        <div className="ad-row">
          <label className="ad-label">
            Categoria
            <select className="ad-input" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              {CATEGORIAS.map((c) => (
                <option key={c.slug} value={c.slug}>{c.nome}</option>
              ))}
            </select>
          </label>
          <label className="ad-label">
            Situação
            <select className="ad-input" value={status} onChange={(e) => setStatus(e.target.value as "disponivel" | "vendida")}>
              <option value="disponivel">Disponível</option>
              <option value="vendida">Vendida</option>
            </select>
          </label>
        </div>

        <label className="ad-label">
          Nome da peça
          <input className="ad-input" value={nome} onChange={(e) => mudarNome(e.target.value)} required />
        </label>

        <label className="ad-label">
          Endereço (link) da peça
          <input
            className="ad-input"
            value={slug}
            onChange={(e) => {
              setSlugManual(true);
              setSlug(e.target.value);
            }}
          />
          <span className="ad-dica">/{categoria}/{slugify(slug || nome) || "..."}</span>
        </label>

        <div className="ad-row">
          <label className="ad-label">
            Preço (R$)
            <input className="ad-input" inputMode="decimal" placeholder="1200" value={preco} onChange={(e) => setPreco(e.target.value)} />
          </label>
          <label className="ad-label">
            Ordem na lista
            <input className="ad-input" inputMode="numeric" value={ordem} onChange={(e) => setOrdem(e.target.value)} />
          </label>
        </div>

        <label className="ad-label">
          Descrição
          <textarea className="ad-input ad-area" rows={4} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>

        <label className="ad-label">
          Medidas
          <input className="ad-input" placeholder="2,00 x 1,50 m" value={medidas} onChange={(e) => setMedidas(e.target.value)} />
        </label>

        <label className="ad-label">
          Detalhes (fio, cor, forro...)
          <input className="ad-input" value={detalhes} onChange={(e) => setDetalhes(e.target.value)} />
        </label>

        <div className="ad-label">
          Fotos
          <div className="ad-fotos">
            {fotos.map((f, i) => (
              <div key={f} className="ad-foto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f} alt={`Foto ${i + 1}`} />
                {i === 0 ? (
                  <span className="ad-capa">Capa</span>
                ) : (
                  <button type="button" className="ad-capa ad-capa-btn" onClick={() => tornarCapa(f)}>
                    Tornar capa
                  </button>
                )}
                <button type="button" className="ad-x" onClick={() => removerFoto(f)} aria-label="Remover foto">×</button>
              </div>
            ))}
            <label className="ad-add">
              {enviando ? "Enviando..." : "+ Adicionar fotos"}
              <input
                type="file"
                accept="image/*"
                multiple
                hidden
                disabled={enviando}
                onChange={(e) => {
                  enviarFotos(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>

        {erro && <p className="ad-erro">{erro}</p>}

        <button className="close-btn ad-btn" type="submit" disabled={salvando || enviando}>
          {salvando ? "Salvando..." : "Salvar anúncio"}
        </button>
      </form>
    </main>
  );
}