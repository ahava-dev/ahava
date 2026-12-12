import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hojeSP } from "@/lib/vendas";
import VendaForm from "../VendaForm";

export default function NovaVenda() {
  return (
    <Suspense fallback={<div className="pg-loading" />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase
    .from("pecas")
    .select("id, nome, categoria, preco, fotos")
    .eq("status", "disponivel")
    .order("nome", { ascending: true });
  return <VendaForm pecas={data ?? []} hoje={hojeSP()} />;
}