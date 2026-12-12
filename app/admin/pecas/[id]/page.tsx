import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Peca } from "@/lib/pecas";
import PecaForm from "../../PecaForm";

export default function EditarPeca({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="pg-loading" />}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("pecas").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  return <PecaForm peca={data as Peca} />;
}