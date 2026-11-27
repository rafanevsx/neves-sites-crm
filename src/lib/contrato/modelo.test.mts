// Testes do modelo do contrato. Rode: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cnpjValido,
  cpfValido,
  dadosVazios,
  dataPorExtenso,
  formatarReais,
  generoDoTipo,
  lacunasVazias,
  mascararDocumento,
  montarContrato,
  nomeDoArquivo,
  numeroPorExtenso,
  progresso,
  textoDoContrato,
  valorPorExtenso,
  type DadosContrato,
} from "./modelo.ts";

// documentos de teste gerados pelo algoritmo (válidos no dígito, não pertencem a ninguém de propósito)
const CPF = "52998224725";
const CNPJ = "11222333000181";

function completo(extra: Partial<DadosContrato> = {}): DadosContrato {
  return {
    ...dadosVazios("2026-11-26"),
    contratante_nome: "Ana Souza",
    contratante_documento: CPF,
    contratante_endereco: "Rua das Flores, 100, Centro, Santo Ângelo/RS",
    contratado_nome: "Seu Estúdio",
    contratado_documento: CPF,
    contratado_endereco: "Av. Brasil, 200, Porto Alegre/RS",
    contratado_email: "contato@seuestudio.exemplo",
    prazo_quantidade: 30,
    valor_total_centavos: 250000,
    forma_pagamento: "Pix",
    foro_cidade_uf: "Porto Alegre/RS",
    local_assinatura: "Porto Alegre",
    ...extra,
  };
}

test("tudo preenchido: nenhuma lacuna sobra e o progresso fica completo", () => {
  const d = completo();
  const c = montarContrato(d);
  assert.equal(lacunasVazias(c).length, 0);
  assert.equal(progresso(d).completo, true);
  const t = textoDoContrato(c);
  assert.ok(!t.includes("["), "não deve haver [rótulo] no texto");
  assert.ok(t.includes("R$ 2.500,00 (dois mil e quinhentos reais)"));
  assert.ok(t.includes("Porto Alegre, 26 de novembro de 2026."));
  assert.ok(t.includes("até 2 (duas) rodadas"));
  assert.ok(t.includes("30 (trinta) dias corridos"));
  assert.ok(!/testemunha/i.test(t));
});

test("vazio: lacunas aparecem como [rótulo] e o progresso conta o que falta", () => {
  const d = dadosVazios("2026-11-26");
  const p = progresso(d);
  assert.equal(p.completo, false);
  assert.ok(p.faltam > 5);
  assert.ok(textoDoContrato(montarContrato(d)).includes("[CPF do contratante]"));
});

test("PF x PJ", () => {
  const pf = textoDoContrato(montarContrato(completo()));
  assert.ok(pf.includes("inscrito(a) no CPF nº 529.982.247-25, com endereço em Rua das Flores"));
  assert.ok(!pf.includes("neste ato representada"));

  const pjDados = completo({ contratante_tipo: "pj", contratante_nome: "Padaria da Ana Ltda", contratante_documento: CNPJ });
  assert.equal(progresso(pjDados).completo, false, "PJ exige representante");
  const pj = textoDoContrato(montarContrato({ ...pjDados, contratante_representante: "Ana Souza, sócia-administradora" }));
  assert.ok(pj.includes("inscrito(a) no CNPJ nº 11.222.333/0001-81, com sede em Rua das Flores"));
  assert.ok(pj.includes(", neste ato representada por Ana Souza, sócia-administradora, doravante denominado(a) CONTRATANTE."));
  assert.ok(pj.includes("CNPJ: 11.222.333/0001-81"));
});

test("à vista esconde entrada e saldo; com entrada mostra os dois", () => {
  const avista = textoDoContrato(montarContrato(completo()));
  assert.ok(!avista.includes("Pagamento inicial:"));
  assert.ok(!avista.includes("Saldo:"));

  const d = completo({ pagamento_modo: "entrada", entrada_centavos: 100000 });
  assert.equal(progresso(d).completo, true);
  const t = textoDoContrato(montarContrato(d));
  assert.ok(t.includes("Pagamento inicial: R$ 1.000,00 (mil reais)"));
  assert.ok(t.includes("Saldo: R$ 1.500,00 (mil e quinhentos reais), na entrega do projeto"));

  const errado = completo({ pagamento_modo: "entrada", entrada_centavos: 300000 });
  assert.equal(progresso(errado).completo, false, "entrada maior que o total não vale");
});

test("listas vazias somem; extras entram no fim da cláusula 1", () => {
  const t = textoDoContrato(montarContrato(completo({ itens_objeto: [], itens_escopo: [], itens_extras: [] })));
  assert.ok(t.includes("O projeto poderá contemplar, conforme escopo contratado."));
  assert.ok(!t.includes("Estrutura de blog;"));
  assert.ok(!t.includes("Poderão fazer parte do projeto:"));

  const comExtra = textoDoContrato(montarContrato(completo({ itens_objeto: ["Área educativa;"], itens_extras: ["Integração com o Instagram"] })));
  assert.ok(comExtra.includes("- Área educativa;\n- Integração com o Instagram;"));
});

test("tipo de projeto e gênero", () => {
  const t = textoDoContrato(montarContrato(completo({ tipo_projeto: "landing page", tipo_projeto_genero: "f" })));
  assert.ok(t.startsWith("CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE CRIAÇÃO E DESENVOLVIMENTO DE LANDING PAGE"));
  assert.ok(t.includes("implementação de uma landing page para a CONTRATANTE"));
  assert.ok(t.includes("os direitos de uso da landing page desenvolvida especificamente para a CONTRATANTE"));

  const site = textoDoContrato(montarContrato(completo()));
  assert.ok(site.includes("implementação de um site para a CONTRATANTE"));
  assert.ok(site.includes("os direitos de uso do site desenvolvido especificamente para a CONTRATANTE"));

  const loja = textoDoContrato(montarContrato(completo({ tipo_projeto: "loja virtual", tipo_projeto_genero: "f" })));
  assert.ok(loja.includes("implementação de uma loja virtual") && loja.includes("da loja virtual desenvolvida especificamente"));

  // tipo digitado à mão: o gênero escolhido manda
  const app = textoDoContrato(montarContrato(completo({ tipo_projeto: "plataforma de cursos", tipo_projeto_genero: "f" })));
  assert.ok(app.includes("uma plataforma de cursos") && app.includes("da plataforma de cursos desenvolvida"));
});

test("gênero do tipo: auxiliar", () => {
  assert.deepEqual(generoDoTipo("m"), { artigo: "um", de: "do", desenvolvido: "desenvolvido" });
  assert.deepEqual(generoDoTipo("f"), { artigo: "uma", de: "da", desenvolvido: "desenvolvida" });
});

test("valores por extenso", () => {
  assert.equal(valorPorExtenso(123456), "mil duzentos e trinta e quatro reais e cinquenta e seis centavos");
  assert.equal(valorPorExtenso(250000), "dois mil e quinhentos reais");
  assert.equal(valorPorExtenso(100), "um real");
  assert.equal(valorPorExtenso(1), "um centavo");
  assert.equal(valorPorExtenso(50), "cinquenta centavos");
  assert.equal(valorPorExtenso(10000), "cem reais");
  assert.equal(valorPorExtenso(10100), "cento e um reais");
  assert.equal(valorPorExtenso(100000000), "um milhão de reais");
  assert.equal(valorPorExtenso(150000000), "um milhão e quinhentos mil reais");
  assert.equal(valorPorExtenso(2100000), "vinte e um mil reais");
  assert.equal(formatarReais(123456), "R$ 1.234,56");
  assert.equal(formatarReais(250000), "R$ 2.500,00");
  assert.equal(numeroPorExtenso(2, "f"), "duas");
  assert.equal(numeroPorExtenso(1, "f"), "uma");
  assert.equal(numeroPorExtenso(21, "f"), "vinte e uma");
  assert.equal(numeroPorExtenso(200, "f"), "duzentas");
  assert.equal(numeroPorExtenso(1001), "mil e um");
  assert.equal(numeroPorExtenso(1999), "mil novecentos e noventa e nove");
});

test("data por extenso", () => {
  assert.equal(dataPorExtenso("2026-11-26"), "26 de novembro de 2026");
  assert.equal(dataPorExtenso("2026-12-01"), "1º de dezembro de 2026");
  assert.equal(dataPorExtenso("2026-03-09"), "9 de março de 2026");
  assert.equal(dataPorExtenso("2026-02-30"), null);
  assert.equal(dataPorExtenso(""), null);
});

test("documentos: dígito verificador e máscara", () => {
  assert.ok(cpfValido("529.982.247-25"));
  assert.ok(!cpfValido("529.982.247-24"));
  assert.ok(!cpfValido("111.111.111-11"));
  assert.ok(cnpjValido("11.222.333/0001-81"));
  assert.ok(!cnpjValido("11.222.333/0001-80"));
  assert.equal(mascararDocumento("pf", "5299822"), "529.982.2");
  assert.equal(mascararDocumento("pf", CPF), "529.982.247-25");
  assert.equal(mascararDocumento("pj", CNPJ), "11.222.333/0001-81");
  const invalido = progresso(completo({ contratante_documento: "52998224724" }));
  assert.equal(invalido.completo, false);
  assert.equal(invalido.campos.find((c) => c.id === "contratante_documento")?.erro, "CPF inválido");
});

test("nome do arquivo sem acento", () => {
  assert.equal(nomeDoArquivo(completo({ contratante_nome: "José Ávila & Cia." })), "contrato-jose-avila-cia-2026-11-26.pdf");
});
