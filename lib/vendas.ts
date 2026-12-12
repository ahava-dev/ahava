export type Venda = {
  id: string;
  peca_id: string | null;
  peca_nome: string;
  categoria: string | null;
  cliente_nome: string;
  cliente_telefone: string | null;
  valor: number;
  forma_pagamento: string;
  data_venda: string;
  observacao: string | null;
  created_at: string;
};

export const FORMAS = ["Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro", "Transferência", "Outro"];

export function dataBR(iso: string) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

export function hojeSP() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
}