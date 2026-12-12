export type Parte = "skin" | "eyes" | "hair" | "tops" | "bottoms" | "shoes";
export type CoresAvatar = Record<Parte, string | null>;

export type AvatarConfig = {
  /** arquivo .vrm do avatar (fica em /public/models) */
  url: string;
  /** categorias em que o avatar aparece */
  categorias: string[];
  /** null = cor original do modelo */
  cores: CoresAvatar;
  /** cor da bolsa no avatar */
  corBolsa: string;
};

// Por enquanto é fixo (1 avatar). Depois isso vem do Supabase, configurado no admin por cliente.
const AVATAR_PADRAO: AvatarConfig = {
  url: "/models/avatar-teste.vrm",
  categorias: ["bolsas"],
  cores: { skin: null, eyes: null, hair: null, tops: null, bottoms: null, shoes: null },
  corBolsa: "#1c1b1a",
};

export function avatarDaCategoria(categoria: string): AvatarConfig | null {
  const a = AVATAR_PADRAO;
  return a.categorias.includes(categoria) ? a : null;
}