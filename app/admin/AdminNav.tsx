import Link from "next/link";

export default function AdminNav({ ativo }: { ativo: "anuncios" | "vendas" | "poses" }) {
  return (
    <nav className="ad-nav">
      <Link href="/admin" className={ativo === "anuncios" ? "ad-nav-on" : ""}>Anúncios</Link>
      <Link href="/admin/vendas" className={ativo === "vendas" ? "ad-nav-on" : ""}>Vendas</Link>
      <Link href="/admin/poses" className={ativo === "poses" ? "ad-nav-on" : ""}>Poses</Link>
    </nav>
  );
}