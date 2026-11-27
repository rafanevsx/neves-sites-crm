"use client";
import { salvarSite } from "@/lib/actions/sites";
import { centavosParaCampo } from "@/lib/format";
import type { Site } from "@/lib/types";
import { BotaoEnviar, CampoDinheiro, Formulario } from "../Formulario";
import { Campo } from "../ui";
import { Selecao } from "../Selecao";

export function FormularioSite({ site, clientes, clienteInicial }: { site?: Site; clientes: { id: string; name: string }[]; clienteInicial?: string }) {
  return (
    <Formulario acao={salvarSite.bind(null, site?.id ?? null)} className="card max-w-3xl p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo rotulo="Cliente" nome="client_id">
          <Selecao id="client_id" name="client_id" required valorInicial={site?.client_id ?? clienteInicial ?? ""} placeholder="Escolha o cliente" rotulo="Cliente" opcoes={clientes.map((c) => ({ valor: c.id, rotulo: c.name }))} />
        </Campo>
        <Campo rotulo="Nome do site" nome="name">
          <input id="name" name="name" required maxLength={120} defaultValue={site?.name} className="input" placeholder="Ex.: Site institucional" />
        </Campo>
        <Campo rotulo="Endereço (URL)" nome="url" className="sm:col-span-2" dica="O endereço completo que o monitoramento vai abrir a cada 5 minutos.">
          <input id="url" name="url" required maxLength={500} defaultValue={site?.url} className="input" inputMode="url" placeholder="https://www.sitedocliente.com.br" />
        </Campo>
        <Campo rotulo="Hospedagem ou plataforma" nome="platform">
          <input id="platform" name="platform" maxLength={80} defaultValue={site?.platform} className="input" list="plataformas" placeholder="Ex.: Vercel" />
          <datalist id="plataformas">
            {["Vercel", "Netlify", "Cloudflare", "Hostinger", "HostGator", "Locaweb", "WordPress", "Wix", "Shopify"].map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Campo>
        <Campo rotulo="Domínio" nome="domain" dica="Em branco: usamos o do endereço.">
          <input id="domain" name="domain" maxLength={253} defaultValue={site?.domain} className="input" placeholder="sitedocliente.com.br" />
        </Campo>
        <Campo rotulo="Vencimento do domínio" nome="domain_expires_on" dica="Avisamos 30 dias antes.">
          <input id="domain_expires_on" name="domain_expires_on" type="date" defaultValue={site?.domain_expires_on ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Data de entrega" nome="delivered_on">
          <input id="delivered_on" name="delivered_on" type="date" defaultValue={site?.delivered_on ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Valor da implantação" nome="setup_price" dica="Quanto o cliente pagou para criar o site.">
          <CampoDinheiro name="setup_price" defaultValue={centavosParaCampo(site?.setup_price_cents || null)} />
        </Campo>
        <div className="flex items-end">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px]">
            <input type="checkbox" name="monitor" defaultChecked={site?.monitor ?? true} className="check" />
            Monitorar se o site está no ar
          </label>
        </div>
        <Campo rotulo="Observações" nome="notes" className="sm:col-span-2">
          <textarea id="notes" name="notes" maxLength={4000} defaultValue={site?.notes} className="input" placeholder="Acessos, onde está o código, combinados..." />
        </Campo>
      </div>
      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
        <BotaoEnviar>{site ? "Salvar alterações" : "Cadastrar site"}</BotaoEnviar>
      </div>
    </Formulario>
  );
}
