/**
 * "Manter conectado por 90 dias".
 *
 * O cookie marcador `painel_lembrar` é gravado no login e NÃO é renovado:
 * - "1" com Max-Age de 90 dias: sessão lembrada, expira 90 dias após o login;
 * - "0" sem Max-Age (cookie de sessão): some quando o navegador é fechado.
 * Se existir sessão do Supabase sem o marcador, o proxy desloga. É isso que garante o teto de 90 dias.
 * Os cookies de auth seguem o marcador: 90 dias (lembrar) ou cookie de sessão (não lembrar).
 */
export const REMEMBER_COOKIE = "painel_lembrar";
export const REMEMBER_DAYS = 90;
export const REMEMBER_MAX_AGE = REMEMBER_DAYS * 24 * 60 * 60;

type CookieOpts = { maxAge?: number; expires?: Date; [k: string]: unknown };

/** Ajusta a validade de um cookie de auth conforme o marcador. Remoções (maxAge 0) passam intactas. */
export function withRememberAge<T extends CookieOpts>(options: T | undefined, remember: boolean): T {
  const opts = { ...(options ?? {}) } as T;
  if (opts.maxAge === 0) return opts;
  delete opts.expires;
  if (remember) opts.maxAge = REMEMBER_MAX_AGE;
  else delete opts.maxAge;
  return opts;
}
