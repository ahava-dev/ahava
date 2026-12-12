import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CATEGORIAS } from "@/lib/categorias";
import PecaForm from "../../../PecaForm";

type P = Promise<{ categoria: string }>;

export default function NovaPeca({ params }: { params: P }) {
  return (
    <Suspense fallback={<div className="pg-loading" />}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: { params: P }) {
  const { categoria } = await params;
  if (!CATEGORIAS.some((c) => c.slug === categoria)) notFound();
  return <PecaForm categoriaInicial={categoria} />;
}