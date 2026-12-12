"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function BotaoApagarVenda({
  id,
  pecaId,
  nome,
}: {
  id: string;
  pecaId: string | null;
  nome: string;
}) {
  const router = useRouter();
  const [apagando, setApagando] = useState(false);

  async function apagar() {
    if (!confirm(`Apagar o registro da venda de "${nome}"?`)) return;
    const voltar = pecaId ? confirm("Voltar a peça para \"Disponível\" no site?") : false;
    setApagando(true);
    const supabase = createClient();
    const { error } = await supabase.from("vendas").delete().eq("id", id);
    if (error) {
      alert("Não consegui apagar: " + error.message);
      setApagando(false);
      return;
    }
    if (voltar && pecaId) {
      await supabase.from("pecas").update({ status: "disponivel" }).eq("id", pecaId);
    }
    router.refresh();
  }

  return (
    <button className="ad-link ad-danger" onClick={apagar} disabled={apagando}>
      {apagando ? "Apagando..." : "Apagar"}
    </button>
  );
}