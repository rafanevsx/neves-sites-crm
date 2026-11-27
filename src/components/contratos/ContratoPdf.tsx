/**
 * PDF do contrato, gerado no navegador com @react-pdf/renderer.
 * Este módulo só é baixado quando a pessoa clica em "Baixar PDF" (import dinâmico no editor).
 * Fonte serifada embutida (Tinos, public/fontes/), com todos os acentos do português.
 */
import { Document, Font, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import type { ContratoMontado, Linha } from "@/lib/contrato/modelo";

let fontesProntas = false;
function registrarFontes() {
  if (fontesProntas) return;
  const base = `${window.location.origin}/fontes`;
  Font.register({
    family: "Tinos",
    fonts: [
      { src: `${base}/tinos-400.woff`, fontWeight: 400 },
      { src: `${base}/tinos-700.woff`, fontWeight: 700 },
      { src: `${base}/tinos-400-italico.woff`, fontWeight: 400, fontStyle: "italic" },
    ],
  });
  // sem hifenização automática (a padrão é a do inglês e quebraria palavras em português)
  Font.registerHyphenationCallback((palavra) => [palavra]);
  fontesProntas = true;
}

const s = StyleSheet.create({
  // sem lineHeight na página: herdado, ele some com o texto de "Página X de Y" (bug do motor); cada texto define o seu.
  // Aqui lineHeight multiplica a altura natural da fonte (Tinos: 1 = ~1,64 do corpo), então 0.88 dá ~1,45.
  pagina: { fontFamily: "Tinos", fontSize: 11, color: "#1a1a1a", paddingTop: 62, paddingBottom: 66, paddingHorizontal: 64 },
  titulo: { fontSize: 12.5, fontWeight: 700, textAlign: "center", lineHeight: 1.25, marginBottom: 20, paddingHorizontal: 20 },
  clausula: { fontSize: 11, fontWeight: 700, lineHeight: 0.88, marginTop: 12, marginBottom: 5 },
  p: { textAlign: "justify", lineHeight: 0.88, marginBottom: 6 },
  lista: { marginBottom: 6, marginLeft: 10 },
  item: { flexDirection: "row", marginBottom: 2 },
  marcador: { width: 12, lineHeight: 0.88 },
  itemTexto: { flex: 1, textAlign: "justify", lineHeight: 0.88 },
  fecho: { textAlign: "right", lineHeight: 0.88, marginTop: 14, marginBottom: 40 },
  assinaturas: { flexDirection: "row", justifyContent: "space-between", gap: 28 },
  assinatura: { flex: 1 },
  linhaAss: { borderTopWidth: 0.8, borderTopColor: "#1a1a1a", marginBottom: 6 },
  papel: { fontWeight: 700, fontSize: 10.5, lineHeight: 1.2, letterSpacing: 0.4, marginBottom: 2 },
  pequeno: { fontSize: 10, lineHeight: 1.2 },
  rodape: { position: "absolute", bottom: 30, left: 64, right: 64, textAlign: "center", fontSize: 8.5, color: "#6b6b6b" },
});

const txt = (l: Linha) => l.map((p) => (typeof p === "string" ? p : (p.texto ?? `[${p.rotulo}]`))).join("");

function DocumentoContrato({ contrato }: { contrato: ContratoMontado }) {
  const blocos = contrato.blocos;
  const fim = blocos.findIndex((b) => b.tipo === "fecho");
  const corpo = fim >= 0 ? blocos.slice(0, fim) : blocos;
  const final = fim >= 0 ? blocos.slice(fim) : [];
  return (
    <Document title="Contrato de prestação de serviços" language="pt-BR" creator="Painel" producer="Painel">
      <Page size="A4" style={s.pagina}>
        {corpo.map((b, i) => {
          if (b.tipo === "titulo") return <Text key={i} style={s.titulo}>{txt(b.partes)}</Text>;
          if (b.tipo === "clausula")
            return (
              <Text key={i} style={s.clausula} minPresenceAhead={40}>
                {b.titulo}
              </Text>
            );
          if (b.tipo === "lista")
            return (
              <View key={i} style={s.lista}>
                {b.itens.map((it, j) => (
                  <View key={j} style={s.item}>
                    <Text style={s.marcador}>•</Text>
                    <Text style={s.itemTexto}>{txt(it)}</Text>
                  </View>
                ))}
              </View>
            );
          if (b.tipo === "paragrafo")
            return (
              // parágrafo que abre uma lista não fica sozinho no pé da página
              <Text key={i} style={s.p} minPresenceAhead={blocos[i + 1]?.tipo === "lista" ? 60 : undefined}>
                {txt(b.partes)}
              </Text>
            );
          return null;
        })}

        {/* local, data e assinaturas sempre juntos na mesma página */}
        <View wrap={false}>
          {final.map((b, i) => {
            if (b.tipo === "fecho") return <Text key={i} style={s.fecho}>{txt(b.partes)}</Text>;
            if (b.tipo === "assinaturas")
              return (
                <View key={i} style={s.assinaturas}>
                  {b.assinaturas.map((a) => (
                    <View key={a.papel} style={s.assinatura}>
                      <View style={s.linhaAss} />
                      <Text style={s.papel}>{a.papel}</Text>
                      {a.linhas.map((l, j) => (
                        <Text key={j} style={s.pequeno}>
                          {txt(l)}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              );
            return null;
          })}
        </View>

        <Text style={s.rodape} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} fixed />
      </Page>
    </Document>
  );
}

/** Gera o PDF e baixa o arquivo (não abre a janela de impressão). */
export async function baixarPdf(contrato: ContratoMontado, nomeArquivo: string) {
  registrarFontes();
  const blob = await pdf(<DocumentoContrato contrato={contrato} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return blob.size;
}
