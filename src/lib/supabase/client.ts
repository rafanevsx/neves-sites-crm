"use client";
import { createBrowserClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";
import { REMEMBER_COOKIE, REMEMBER_MAX_AGE, withRememberAge } from "./remember";

let client: ReturnType<typeof createBrowserClient> | undefined;

const readCookies = () => parseCookieHeader(document.cookie).map((c) => ({ name: c.name, value: c.value ?? "" }));
const isRemembered = () => readCookies().some((c) => c.name === REMEMBER_COOKIE && c.value === "1");

export function createClient() {
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: readCookies,
      setAll(cookies) {
        const remember = isRemembered();
        for (const { name, value, options } of cookies) {
          document.cookie = serializeCookieHeader(name, value, withRememberAge(options, remember));
        }
      },
    },
  });
  return client;
}

/** Grava o marcador antes do login: define por quanto tempo a sessão vale. */
export function setRememberPreference(remember: boolean) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = remember
    ? `${REMEMBER_COOKIE}=1; Path=/; Max-Age=${REMEMBER_MAX_AGE}; SameSite=Lax${secure}`
    : `${REMEMBER_COOKIE}=0; Path=/; SameSite=Lax${secure}`;
}
