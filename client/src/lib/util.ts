/** Vibra o aparelho quando o navegador permite (feedback de toque). */
export function vibrar(padrao: number | number[] = 12): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(padrao);
    } catch {
      // Alguns navegadores bloqueiam sem gesto do usuario.
    }
  }
}

export function classes(...valores: (string | false | null | undefined)[]): string {
  return valores.filter(Boolean).join(' ');
}

const CHAVE_ID = 'bozo:playerId';
const CHAVE_NOME = 'bozo:nome';

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // Modo privado pode bloquear: o app segue funcionando sem persistir.
  }
}

/** Id estavel do aparelho: permite reconectar na sala sem perder a cartela. */
export function meuPlayerId(): string {
  const salvo = ler(CHAVE_ID);
  if (salvo) return salvo;
  const novo =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `p-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  gravar(CHAVE_ID, novo);
  return novo;
}

export function nomeSalvo(): string {
  return ler(CHAVE_NOME) ?? '';
}

export function salvarNome(nome: string): void {
  gravar(CHAVE_NOME, nome);
}

export function idLocal(prefixo: string): string {
  return `${prefixo}-${Math.random().toString(36).slice(2, 9)}`;
}

const CHAVE_SALA = 'bozo:sala';

export interface SalaSalva {
  codigo: string;
  nome: string;
}

/**
 * Guarda a sala atual na aba: recarregar a pagina no meio da partida
 * volta direto para o jogo, sem perder a cartela.
 */
export function salvarSala(sala: SalaSalva): void {
  try {
    sessionStorage.setItem(CHAVE_SALA, JSON.stringify(sala));
  } catch {
    // Sem sessionStorage a reconexao automatica simplesmente nao acontece.
  }
}

export function salaSalva(): SalaSalva | null {
  try {
    const bruto = sessionStorage.getItem(CHAVE_SALA);
    if (!bruto) return null;
    const dados = JSON.parse(bruto) as SalaSalva;
    return dados?.codigo ? dados : null;
  } catch {
    return null;
  }
}

export function limparSala(): void {
  try {
    sessionStorage.removeItem(CHAVE_SALA);
  } catch {
    // ignora
  }
}

/**
 * Convida alguem para a sala: usa o compartilhamento nativo do celular
 * e cai para a area de transferencia quando ele nao existe.
 */
export async function convidar(codigo: string): Promise<'compartilhado' | 'copiado' | 'falhou'> {
  const texto = `Bora jogar Bozó? Entre na sala ${codigo}: ${location.origin}`;
  if (typeof navigator !== 'undefined' && 'share' in navigator) {
    try {
      await navigator.share({ title: 'Bozó', text: texto, url: location.origin });
      return 'compartilhado';
    } catch {
      // Cancelado pelo usuario ou sem permissao: tenta copiar.
    }
  }
  try {
    await navigator.clipboard.writeText(texto);
    return 'copiado';
  } catch {
    return 'falhou';
  }
}
