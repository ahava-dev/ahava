import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import Sair from "../Sair";
import AdminNav from "../AdminNav";
import EditorPose from "./EditorPose";

export default function PosesPage() {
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

  return (
    <main className="pg">
      <header className="pg-top ad-top">
        <AdminNav ativo="poses" />
        <span className="ad-user">
          {email} <Sair />
        </span>
      </header>

      <section className="pg-head">
        <h1 className="pg-title">Poses</h1>
        <span className="cat-rule" aria-hidden="true" />
        <p className="pg-sub">Monta a pose do avatar de cada cliente VIP.</p>
      </section>

      <EditorPose />
    </main>
  );
}