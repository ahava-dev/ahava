"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { caminhoDaFoto } from "@/lib/slug";

export default function BotaoApagar({
  id,
  nome,
  fotos,
}: {
  id: string;
  nome: string;
  fotos: string[];
}) {
  const router = useRouter();
  const [apagando, setApagando] = useState(false);

  async function apagar() {
    if (!confirm(`Apagar "${nome}"? Isso não dá pra desfazer.`)) return;
    setApagando(true);
    const supabase = createClient();
    const { error } = await supabase.from("pecas").delete().eq("id", id);
    if (error) {
      alert("Não consegui apagar: " + error.message);
      setApagando(false);
      return;
    }
    const caminhos = fotos.map(caminhoDaFoto).filter(Boolean) as string[];
    if (caminhos.length) await supabase.storage.from("pecas").remove(caminhos);
    router.refresh();
  }

  return (
    <button className="ad-link ad-danger" onClick={apagar} disabled={apagando}>
      {apagando ? "Apagando..." : "Apagar"}
    </button>
  );
}