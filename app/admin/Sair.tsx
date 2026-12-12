"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Sair() {
  const router = useRouter();
  return (
    <button
      className="pg-back ad-sair"
      onClick={async () => {
        await createClient().auth.signOut();
        router.replace("/admin/login");
        router.refresh();
      }}
    >
      Sair
    </button>
  );
}