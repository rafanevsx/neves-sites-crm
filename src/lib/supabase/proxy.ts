import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";
import { MODO_DEMO } from "@/lib/demo";
import { REMEMBER_COOKIE, withRememberAge } from "./remember";

/** Páginas abertas para quem não entrou. Todo o resto do painel exige login. */
const PUBLICAS = ["/entrar", "/criar-conta"];
/** Modo demonstração: a capa e a rota que entra sozinha na conta de demonstração. */
const PUBLICAS_DEMO = ["/demo", "/demo/entrar"];

/** Renova a sessão, aplica o "manter conectado" e manda para /entrar quem não está logado. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const marker = request.cookies.get(REMEMBER_COOKIE)?.value;
  const remember = marker === "1";

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, withRememberAge(options, remember)));
        if (headers) Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  let user = data?.claims;
  const { pathname } = request.nextUrl;

  // sessão sem marcador = navegador foi fechado (sessão curta) ou passaram os 90 dias: desloga
  if (user && !marker) {
    await supabase.auth.signOut({ scope: "local" });
    user = undefined;
  }

  // conector MCP: autentica pelo próprio token (não usa sessão do navegador)
  if (pathname === "/api/mcp" || pathname.startsWith("/api/mcp/")) return response;

  if (MODO_DEMO && !user && pathname.startsWith("/api/")) return NextResponse.json({ erro: "Abra o painel primeiro." }, { status: 401 });

  if (MODO_DEMO && !user && !PUBLICAS_DEMO.includes(pathname)) {
    // demonstração: "/" mostra a capa; qualquer outra página entra direto (sem tela de login)
    const url = request.nextUrl.clone();
    url.search = "";
    if (pathname === "/" || pathname === "/entrar" || pathname === "/criar-conta") url.pathname = "/demo";
    else {
      url.pathname = "/demo/entrar";
      url.searchParams.set("para", pathname + request.nextUrl.search);
    }
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  }

  if (!MODO_DEMO && !user && !PUBLICAS.includes(pathname)) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ erro: "Entre no painel primeiro." }, { status: 401 });
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname);
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c)); // leva junto a limpeza/renovação dos cookies
    return res;
  }
  return response;
}
