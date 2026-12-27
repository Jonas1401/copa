/** Quem curtiu um status, na ordem em que curtiu. Só o dono do status recebe. */
export type QuemCurtiu = { motoristaId: number; nome: string };

export type StatusPublicacao = {
  id: number; motoristaId: number; nome: string; tipo: string;
  criadoEm: string; expiraEm: string; fotoVersao: string | null;
  /** O ESTADO da curtida de quem está vendo (vem para todos). */
  curtiu?: boolean;
  /** Total e nomes: preenchidos APENAS nas publicações do próprio motorista. */
  curtidas?: number | null; curtidores?: QuemCurtiu[] | null;
  /** Contagem e nomes de quem abriu o status, exclusivamente para o dono. */
  visualizacoes?: number | null; visualizadores?: { motoristaId: number; nome: string }[] | null;
};
/** Um círculo por pessoa, com suas publicações na ordem em que foram enviadas. */
export function agruparStatus(lista: StatusPublicacao[], agora = Date.now()) {
  const grupos = new Map<number, StatusPublicacao[]>();
  for (const status of lista) {
    if (new Date(status.expiraEm).getTime() <= agora) continue;
    const grupo = grupos.get(status.motoristaId) ?? [];
    grupo.push(status);
    grupos.set(status.motoristaId, grupo);
  }
  return [...grupos.values()]
    .map((grupo) => grupo.sort((a, b) => Date.parse(a.criadoEm) - Date.parse(b.criadoEm)))
    .sort((a, b) => Date.parse(b[b.length - 1].criadoEm) - Date.parse(a[a.length - 1].criadoEm));
}
export function horarioStatus(data: string, agora = Date.now()) {
  const minutos = Math.max(0, Math.floor((agora - Date.parse(data)) / 60_000));
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  return `há ${Math.floor(minutos / 60)} h`;
}
