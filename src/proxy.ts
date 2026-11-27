import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // tudo passa pelo proxy, menos arquivos estáticos
  // (pastas de public/ e qualquer imagem ou fonte, senão o login redireciona o arquivo)
  matcher: [
    "/((?!_next/static|_next/image|icones-3d|capa|textura|favicon.ico|icon.svg|robots.txt|.*\\.(?:webp|png|jpg|jpeg|gif|svg|ico|avif|woff2?)$).*)",
  ],
};
