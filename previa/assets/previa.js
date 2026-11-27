// Prévia estática (sem o JavaScript do app). Fonte deste arquivo: scripts/previa/modelo/previa.js
// - tema claro/escuro/automático e abas do funil funcionando;
// - cor, nome e imagens de teste da capa (ficam só neste navegador; a cor vale para todas as telas da prévia);
// - aviso de que botões que salvariam dados não fazem nada aqui.
(function () {
  var html = document.documentElement;
  function ler(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  }
  function gravar(k, v) {
    try {
      v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    } catch (e) {}
  }

  // texto branco ou escuro sobre a cor, o que der mais contraste
  function corSobre(hex) {
    var c = [1, 3, 5].map(function (i) {
      var v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? "#ffffff" : "#16161a";
  }
  function aplicarCor(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return;
    html.style.setProperty("--brand", hex);
    html.style.setProperty("--on-brand", corSobre(hex));
    document.querySelectorAll("[data-cor]").forEach(function (b) {
      b.setAttribute("aria-checked", String(b.getAttribute("data-cor") === hex));
    });
  }

  var tema = ler("previa-tema");
  if (tema) html.setAttribute("data-theme", tema);
  aplicarCor(ler("previa-cor"));

  // ------------------------------------------------------------ boas-vindas (uma vez por navegador)
  var REPO = "https://github.com/d1g4odev/painel-crm-sites";
  function montarBoasVindas() {
    var d = document.createElement("dialog");
    d.className = "boas-vindas";
    d.setAttribute("aria-labelledby", "bv-titulo");
    d.setAttribute("aria-describedby", "bv-texto");
    d.innerHTML =
      '<div class="bv-corpo">' +
      '<button type="button" class="bv-fechar" aria-label="Fechar" data-livre><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></button>' +
      '<img class="bv-icone icone-3d" src="img/icones-3d/foguete.webp" alt="" width="64" height="64">' +
      '<h2 id="bv-titulo" class="bv-titulo">Boas-vindas à prévia</h2>' +
      '<div id="bv-texto" class="bv-texto">' +
      "<p>Este é um projeto de código aberto: um painel de gestão para quem vende sites.</p>" +
      "<p>Aqui você vê como ele funciona na prática: clientes, mensalidades, sites no ar, cobranças e o funil de vendas.</p>" +
      "<p>Os dados são fictícios e nada é salvo nesta prévia.</p>" +
      "<p>Quer usar com os seus clientes? O código está no GitHub, é só baixar.</p>" +
      "</div>" +
      '<div class="bv-acoes" data-livre>' +
      '<button type="button" class="btn btn-primary" data-bv-fechar autofocus>Explorar a demonstração</button>' +
      '<a class="btn capa-baixar" href="' + REPO + '" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2"/></svg>Baixar o projeto open source</a>' +
      "</div>" +
      '<p class="bv-autor">Feito por <a href="https://x.com/devjuninho" target="_blank" rel="noopener noreferrer">@devjuninho</a></p>' +
      "</div>";
    document.body.appendChild(d);
    function fechar() {
      gravar("previa-boas-vindas", "1");
      if (d.open) d.close();
    }
    d.addEventListener("close", function () {
      gravar("previa-boas-vindas", "1");
    });
    d.addEventListener("click", function (ev) {
      if (ev.target === d || ev.target.closest(".bv-fechar, [data-bv-fechar]")) fechar();
    });
    return d;
  }
  function abrirBoasVindas() {
    var d = document.querySelector("dialog.boas-vindas") || montarBoasVindas();
    if (!d.open && d.showModal) d.showModal();
  }
  function linkSobre(classe) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = classe;
    b.setAttribute("data-livre", "");
    b.textContent = "Sobre esta demonstração";
    b.addEventListener("click", abrirBoasVindas);
    return b;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var faixa = document.querySelector(".previa-faixa");
    if (faixa) faixa.appendChild(linkSobre(""));
    var acoes = document.querySelector(".capa-links") || document.querySelector(".capa-acoes");
    if (acoes) acoes.appendChild(linkSobre("capa-sobre"));
    montarBoasVindas();
    if (ler("previa-boas-vindas") !== "1") setTimeout(abrirBoasVindas, 350);
    aplicarCor(ler("previa-cor"));
    var t = html.getAttribute("data-theme");
    document.querySelectorAll('[role="radiogroup"][aria-label="Tema"] button').forEach(function (b, i) {
      b.setAttribute("aria-checked", String(t ? (t === "light" ? i === 0 : i === 1) : i === 2));
    });
    var nome = ler("previa-nome");
    if (nome) trocarNome(nome);
  });

  function trocarNome(v) {
    var n = (v || "").trim() || "Seu Estúdio";
    document.querySelectorAll('[data-alvo="nome"]').forEach(function (el) {
      el.textContent = n;
    });
    var campo = document.querySelector('[data-slot="nome"]');
    if (campo && campo !== document.activeElement) campo.value = v || "";
  }

  // kit da capa: nome e imagens
  document.addEventListener("input", function (ev) {
    if (ev.target.matches('[data-slot="nome"]')) {
      trocarNome(ev.target.value);
      gravar("previa-nome", ev.target.value.trim() || null);
    }
  });
  document.addEventListener("change", function (ev) {
    var alvo = ev.target;
    if (!alvo.matches('input[type="file"][data-slot]') || !alvo.files || !alvo.files[0]) return;
    var leitor = new FileReader();
    leitor.onload = function () {
      document.querySelectorAll('[data-alvo="' + alvo.getAttribute("data-slot") + '"]').forEach(function (img) {
        img.src = leitor.result;
        img.hidden = false;
        var vazio = img.parentElement && img.parentElement.querySelector(".slot-vazio");
        if (vazio) vazio.hidden = true;
      });
    };
    leitor.readAsDataURL(alvo.files[0]);
  });

  var timer;
  function avisar(texto) {
    var el = document.querySelector(".previa-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "previa-toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = texto;
    clearTimeout(timer);
    timer = setTimeout(function () {
      el.remove();
    }, 2600);
  }

  document.addEventListener("click", function (ev) {
    var alvo = ev.target.closest("button, a, select");
    if (!alvo) return;

    // cor da marca
    if (alvo.hasAttribute("data-cor")) {
      var cor = alvo.getAttribute("data-cor");
      aplicarCor(cor);
      gravar("previa-cor", cor === "#4a47d6" ? null : cor);
      return;
    }

    // tema
    var grupo = alvo.closest('[role="radiogroup"][aria-label="Tema"]');
    if (grupo && alvo.tagName === "BUTTON") {
      var botoes = grupo.querySelectorAll("button");
      var i = Array.prototype.indexOf.call(botoes, alvo);
      var valor = i === 0 ? "light" : i === 1 ? "dark" : null;
      if (valor) html.setAttribute("data-theme", valor);
      else html.removeAttribute("data-theme");
      gravar("previa-tema", valor);
      botoes.forEach(function (b, j) {
        b.setAttribute("aria-checked", String(j === i));
      });
      return;
    }

    // abas do funil no celular
    if (alvo.getAttribute("role") === "tab") {
      var abas = Array.prototype.slice.call(alvo.parentElement.children);
      var k = abas.indexOf(alvo);
      abas.forEach(function (a, j) {
        a.setAttribute("aria-selected", String(j === k));
        a.classList.toggle("bg-surface", j === k);
        a.classList.toggle("font-medium", j === k);
      });
      document.querySelectorAll("section[aria-label]").forEach(function (s, j) {
        if (!s.classList.contains("lg:flex")) return;
        s.classList.toggle("hidden", j !== k);
        s.classList.toggle("flex", j === k);
      });
      return;
    }

    if (alvo.closest("[data-livre]")) return;

    // assistente de IA (precisa do painel de verdade)
    if (alvo.classList.contains("lancador-ia") || /assistente/i.test(alvo.getAttribute("aria-label") || "")) {
      ev.preventDefault();
      avisar("Na prévia o assistente não conversa. Veja ele funcionando na demonstração: painel-open-source.vercel.app");
      return;
    }

    if (alvo.tagName === "A") {
      var href = alvo.getAttribute("href") || "";
      if (href === "#" || href.indexOf("wa.me") > -1) {
        ev.preventDefault();
        avisar(href.indexOf("wa.me") > -1 ? "No painel de verdade, isto abre o WhatsApp com a mensagem pronta." : "Esta tela não faz parte da prévia.");
      }
      return;
    }
    if (alvo.tagName === "BUTTON") {
      ev.preventDefault();
      avisar("Na prévia os botões não salvam nada. Instale o painel para usar de verdade.");
    }
  });

  document.addEventListener("submit", function (ev) {
    ev.preventDefault();
    avisar("Na prévia os botões não salvam nada. Instale o painel para usar de verdade.");
  });
})();
