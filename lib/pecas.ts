import { createPublicClient } from "./supabase/public";

export type Peca = {
  id: string;
  categoria: string;
  slug: string;
  nome: string;
  descricao: string | null;
  preco: number | null;
  medidas: string | null;
  detalhes: string | null;
  fotos: string[];
  status: "disponivel" | "vendida";
  ordem: number;
  created_at: string;
};

export function brl(v: number | null) {
  if (v === null || v === undefined) return "Consulte o valor";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export async function listarPecas(categoria: string): Promise<Peca[]> {
  const { data } = await createPublicClient()
    .from("pecas")
    .select("*")
    .eq("categoria", categoria)
    .order("status", { ascending: true })
    .order("ordem", { ascending: true })
    .order("created_at", { ascending: false });
  return (data ?? []) as Peca[];
}

export async function buscarPeca(categoria: string, slug: string): Promise<Peca | null> {
  const { data } = await createPublicClient()
    .from("pecas")
    .select("*")
    .eq("categoria", categoria)
    .eq("slug", slug)
    .maybeSingle();
  return (data as Peca) ?? null;
}