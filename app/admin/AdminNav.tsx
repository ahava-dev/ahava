import Link from "next/link";

export default function AdminNav({ ativo }: { ativo: "anuncios" | "vendas" }) {
  return (
    <nav className="ad-nav">
      <Link href="/admin" className={ativo === "anuncios" ? "ad-nav-on" : ""}>Anúncios</Link>
      <Link href="/admin/vendas" className={ativo === "vendas" ? "ad-nav-on" : ""}>Vendas</Link>
    </nav>
  );
}