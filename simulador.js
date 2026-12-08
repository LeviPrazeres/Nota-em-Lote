// Simulação do Nota em Lote dentro do site. Tudo é fictício e fica só na memória da página.
(() => {
  const app = document.getElementById("sim-app");
  if (!app) return;
  const janela = app.closest(".sim-janela");

  // ---------- dados fictícios ----------
  let semente = 7;
  const sorte = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
  const inteiro = (a, b) => a + Math.floor(sorte() * (b - a + 1));
  const um = lista => lista[Math.floor(sorte() * lista.length)];
  const digitos = n => Array.from({ length: n }, () => inteiro(0, 9)).join("");

  const FORNECEDORES = ["Atacado Vale Verde", "Distribuidora Ponto Norte", "Indústria Sol Nascente", "Comercial Três Rios",
    "Laticínios Campo Belo", "Embalagens Prisma", "Bebidas Pedra Alta", "Higiene e Cia Lumiar"];
  const CLIENTES = ["Restaurante Sabor da Vila", "Escola Pequeno Saber", "Hotel Brisa Mansa", "Clínica Vida Plena",
    "Condomínio Jardim das Águas", "Lanchonete Ponto Certo"];
  const PRODUTOS = ["Mercadoria A - caixa", "Mercadoria B - fardo", "Item C - unidade", "Item D - pacote", "Produto E - kit"];

  const brl = v => "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // total e "faltam" reproduzem os números da demonstração
  function gerarNotas(tipo, qtd, total, faltam) {
    const pesos = Array.from({ length: qtd }, () => 0.15 + sorte());
    const soma = pesos.reduce((a, b) => a + b, 0);
    let numero = inteiro(1000, 40000), resto = Math.round(total * 100);
    return pesos.map((p, i) => {
      numero += inteiro(1, 29);
      const centavos = i === qtd - 1 ? resto : Math.round(total * 100 * p / soma);
      resto -= centavos;
      return {
        numero, tipo, valor: centavos / 100,
        data: String(1 + Math.floor(i * 27 / Math.max(qtd - 1, 1))).padStart(2, "0") + "/11/2026",
        nome: um(tipo === "entrada" ? FORNECEDORES : CLIENTES),
        chave: "292611" + "99" + digitos(12) + "55001" + String(numero).padStart(9, "0") + digitos(10),
        baixada: i < qtd - faltam,
      };
    });
  }

  // fluxo: "ok" | "sem" | "falha" | "nada"
  const fluxo = (estado, notas = []) => ({ estado, notas });
  function empresa(nome, cnpj, regime, entrada, saida, plano) {
    return { nome, cnpj, regime, entrada, saida, plano };
  }
  // plano = resultado que o download em lote entrega: [entradas, total, faltam] ou "sem"/"falha"
  function montar(tipo, p) {
    if (typeof p === "string") return fluxo(p);
    return fluxo("ok", gerarNotas(tipo, p[0], p[1], p[2] || 0));
  }
  function cadastrada(nome, cnpj, regime, ent, sai) {
    const e = montar("entrada", ent), s = montar("saida", sai);
    return empresa(nome, cnpj, regime, e, s, { entrada: e, saida: s });
  }
  function importada(nome, cnpj, regime, ent, sai) {
    const plano = { entrada: montar("entrada", ent), saida: montar("saida", sai) };
    [...plano.entrada.notas, ...plano.saida.notas].forEach(n => n.baixada = false);
    return empresa(nome, cnpj, regime, fluxo("nada"), fluxo("nada"), plano);
  }

  const empresas = [
    cadastrada("ALICERCE MATERIAIS DE CONSTRUCAO LTDA", "99.000.005/0001-81", "Lucro Presumido", [25, 134202.36], "sem"),
    cadastrada("AUTO PECAS HORIZONTE LTDA", "99.000.003/0001-92", "Lucro Real", [29, 141240.76], [41, 96776.42]),
    cadastrada("BOUTIQUE FLOR DE LIS LTDA", "99.000.006/0001-26", "MEI", "falha", "falha"),
    cadastrada("DISTRIBUIDORA SERRA AZUL LTDA", "99.000.007/0001-70", "Lucro Real", [57, 482092.95], [63, 351553.87]),
    cadastrada("FARMACIA BEM VIVER LTDA", "99.000.002/0001-48", "Lucro Presumido", [36, 90060.13], [22, 20529.51]),
    cadastrada("MERCADINHO AURORA LTDA", "99.000.001/0001-01", "Simples Nacional", [48, 151048.26], [31, 37175.96, 6]),
    cadastrada("PADARIA TRIGO DOURADO LTDA", "99.000.004/0001-37", "Simples Nacional", [18, 19401.55], [12, 6166]),
  ];
  const paraImportar = [
    importada("CONSTRUTORA PEDRA FIRME LTDA", "99.000.101/0001-20", "Lucro Real", [21, 88410.2], [14, 132900]),
    importada("PET SHOP AMIGO FIEL LTDA", "99.000.102/0001-74", "Simples Nacional", [16, 12880.45], [27, 18340.9]),
    importada("OTICA OLHAR CLARO LTDA", "99.000.103/0001-19", "Simples Nacional", [9, 21750], [19, 33215.6]),
    importada("PAPELARIA PONTO E VIRGULA LTDA", "99.000.104/0001-63", "MEI", [7, 3980.3], "sem"),
  ];

  // ---------- estado da tela ----------
  const ui = { empresa: null, regime: "Todos", busca: "", conf: null, lado: "entrada", filtro: "todas", campo: "numero", texto: "" };
  let relogios = [];
  const depois = (ms, f) => relogios.push(setTimeout(f, ms));
  const parar = () => { relogios.forEach(clearTimeout); relogios = []; };

  app.innerHTML = '<div class="tela-sim" style="height:100%"></div><div class="camada"></div>';
  const tela = app.querySelector(".tela-sim");
  const camada = app.querySelector(".camada");

  let avisoAtual;
  function aviso(texto) {
    avisoAtual?.remove();
    const el = document.createElement("div");
    el.className = "aviso";
    el.setAttribute("role", "status");
    el.textContent = texto;
    app.append(el);
    avisoAtual = el;
    setTimeout(() => el.remove(), 3500);
  }

  function abrirJanela(titulo, corpo, tamanho = "") {
    camada.innerHTML = `<div class="veu"><div class="jan ${tamanho}" role="dialog" aria-label="${titulo}">
      <div class="jan-t"><span>${titulo}</span><button type="button" data-a="fechar" aria-label="Fechar">×</button></div>
      <div class="jan-c">${corpo}</div></div></div>`;
  }
  const fecharJanela = () => { parar(); camada.innerHTML = ""; };

  // ---------- painel ----------
  const soma = notas => notas.reduce((a, n) => a + n.valor, 0);
  const bolinha = f => `<i class="${f.estado}" title="${{ ok: "baixado", sem: "sem notas", falha: "falhou", nada: "não baixado" }[f.estado]}"></i>`;
  function valor(f, rotulo) {
    if (f.estado === "ok") return `<span class="v mono" data-r="${rotulo}">${brl(soma(f.notas))}</span>`;
    if (f.estado === "sem") return `<span class="v mono zero" data-r="${rotulo}">R$ 0,00</span>`;
    return `<span class="v mono nada" data-r="${rotulo}">—</span>`;
  }
  const curto = r => r === "Simples Nacional" ? "Simples" : r;

  function linhasEmpresas() {
    const q = ui.busca.trim().toLowerCase();
    const lista = empresas.filter(e => (ui.regime === "Todos" || e.regime === ui.regime) &&
      (!q || e.nome.toLowerCase().includes(q) || e.cnpj.includes(q)));
    if (!lista.length) return '<div class="nada-aqui">Nenhuma empresa encontrada.</div>';
    return lista.map(e => `<button type="button" class="emp" data-a="abrir" data-i="${empresas.indexOf(e)}">
      <span style="min-width:0"><span class="bolas">${bolinha(e.entrada)}${bolinha(e.saida)}</span>
        <span class="nome">${e.nome}</span><span class="cnpj mono">${e.cnpj}</span></span>
      <span><span class="etq">${curto(e.regime)}</span></span>
      ${valor(e.entrada, "Entradas")}${valor(e.saida, "Saídas")}</button>`).join("");
  }

  function painel() {
    const regimes = ["Todos", "Lucro Presumido", "Lucro Real", "MEI", "Simples Nacional"];
    const quantos = r => r === "Todos" ? empresas.length : empresas.filter(e => e.regime === r).length;
    tela.innerHTML = `<div class="rola">
      <div class="p-topo">
        <div class="p-logo serif">F</div>
        <div><div class="olho">Escritório</div><div class="p-nome serif">Painel do Contador</div></div>
        <div class="comp"><button type="button" data-a="mes" aria-label="Mês anterior">‹</button>
          <span><span class="olho">Competência</span><br><b class="mono">11/2026</b></span>
          <button type="button" data-a="mes" aria-label="Próximo mês">›</button></div>
        <input class="p-busca" placeholder="⌕  Buscar empresa ou CNPJ" aria-label="Buscar empresa ou CNPJ" value="${ui.busca.replace(/"/g, "&quot;")}">
      </div>
      <div class="p-corpo">
        <div class="p-cab">
          <div><div class="olho">Competência 11/2026</div><div class="mes serif">Novembro de 2026</div></div>
          <div class="p-acoes">
            <button type="button" class="btn" data-a="downloads">Downloads</button>
            <button type="button" class="btn" data-a="importar">Importar empresas</button>
            <button type="button" class="btn verde" data-a="nova">+ Nova empresa</button>
          </div>
        </div>
        <div class="cartao emp-caixa">
          <div class="h serif">Empresas</div>
          <div class="abas">${regimes.map(r => `<button type="button" data-a="regime" data-r="${r}" aria-pressed="${ui.regime === r}">${r}<i>${quantos(r)}</i></button>`).join("")}</div>
          <div class="emp-cab olho"><span>Empresa</span><span>Regime</span><span>Entradas</span><span>Saídas</span></div>
          <div class="emp-lista">${linhasEmpresas()}</div>
        </div>
      </div></div>`;
  }

  // ---------- documentos fiscais ----------
  const notasDe = (e, tipo) => tipo === "todas" ? [...e.entrada.notas, ...e.saida.notas] : e[tipo].notas;
  const contas = notas => {
    const baixadas = notas.filter(n => n.baixada).length;
    return { total: notas.length, baixadas, faltam: notas.length - baixadas, pct: notas.length ? Math.round(100 * baixadas / notas.length) : 0 };
  };
  const nums = itens => `<div class="nums">${itens.map(([r, v, c]) => `<span><span class="olho">${r}</span><b class="serif ${c || ""}">${v}</b></span>`).join("")}</div>`;
  const barra = c => `<div class="barra-c"><i style="width:${c.pct}%"></i><u style="width:${c.total ? 100 - c.pct : 0}%"></u></div>`;

  function cartao(e, tipo, titulo, descricao) {
    const c = contas(notasDe(e, tipo));
    const fluxos = tipo === "todas" ? [e.entrada, e.saida] : [e[tipo]];
    const vazio = !c.total;
    let selo = "", texto;
    if (tipo === "todas") selo = `<span class="selo">${fluxos.filter(f => f.estado === "ok").length} de 2 planilhas</span>`;
    else if (e[tipo].estado === "ok") selo = '<span class="selo">NF-e ✓</span>';
    if (!vazio) texto = c.faltam ? `${c.pct}% conciliado · ${c.faltam} nota(s) sem XML` : "Tudo conciliado.";
    else if (fluxos.some(f => f.estado === "falha")) texto = "Falha no download: senha da SEFAZ incorreta.";
    else if (fluxos.every(f => f.estado === "sem")) texto = "A SEFAZ não trouxe notas neste período.";
    else texto = "Planilha ainda não baixada.";
    return `<div class="card ${vazio ? "vazio" : c.faltam ? "falta" : ""}">
      <div class="card-h"><div><span class="n serif">${titulo}</span><small>${descricao}</small></div>${selo}</div>
      ${nums([["Planilha", c.total], ["XML na pasta", c.baixadas], ["Faltantes", c.faltam, c.faltam ? "vermelho" : ""]])}
      ${barra(c)}
      <p class="${!vazio && !c.faltam ? "verde-txt" : ""}">${texto}</p>
      <div class="card-b">${vazio ? '<button type="button" class="btn" data-a="baixar-tudo">Baixar</button>' :
        `<button type="button" class="btn verde" data-a="conferir" data-t="${tipo}">Conferir →</button>` +
        (c.faltam && tipo !== "todas" ? `<button type="button" class="btn" data-a="faltantes" data-t="${tipo}">Baixar faltantes</button>` : "")}</div>
    </div>`;
  }

  const ladoAtual = () => ui.conf === "todas" ? ui.lado : ui.conf;

  function linhasNotas(e) {
    const q = ui.texto.trim().toLowerCase();
    const lista = notasDe(e, ladoAtual()).filter(n =>
      (ui.filtro === "todas" || (ui.filtro === "baixadas") === n.baixada) &&
      (!q || String(n[ui.campo]).toLowerCase().includes(q)));
    if (!lista.length) return '<div class="nada-aqui">Nenhuma nota neste filtro.</div>';
    return lista.map(n => `<button type="button" class="nota ${n.baixada ? "" : "falta"}" data-a="nota" data-n="${n.chave}" title="Abrir a nota">
      <span>${n.numero}</span><span>${n.data}</span><span>${n.nome}</span><span>${n.chave}</span>
      <span class="val">${brl(n.valor)}</span><span class="xml">${n.baixada ? "✓ <em>baixada</em>" : "✕ <em>faltante</em>"}</span></button>`).join("");
  }

  function conferencia(e) {
    if (!ui.conf) return "";
    const todas = notasDe(e, ui.conf), c = contas(todas), l = contas(notasDe(e, ladoAtual()));
    const nome = { entrada: "Entradas", saida: "Saídas", todas: "Entradas e saídas" }[ui.conf];
    const aba = (a, v, rotulo, n, atual) => `<button type="button" data-a="${a}" data-v="${v}" aria-pressed="${atual === v}">${rotulo}<i>${n}</i></button>`;
    return `<div class="conferencia">
      <div class="conf-t"><span class="olho">Conferência · ${nome}</span><span class="serif">Competência 11/2026</span>
        <button type="button" data-a="fechar-conf">Fechar ×</button></div>
      <div class="cartao resumo">
        ${nums([["Notas", c.total], ["Valor", brl(soma(todas))], ["Baixadas", c.baixadas, "verde-txt"], ["Faltantes", c.faltam, c.faltam ? "vermelho" : "verde-txt"]])}
        ${c.faltam ? `<button type="button" class="btn verde" data-a="faltantes" data-t="${ui.conf}">Baixar faltantes</button>` : ""}
        <small>${c.faltam ? c.pct + "% conciliado" : "Tudo baixado"}</small>
        ${barra(c)}
      </div>
      ${ui.conf === "todas" ? `<div class="filtros"><div class="abas">${aba("lado", "entrada", "Entradas", e.entrada.notas.length, ui.lado)}${aba("lado", "saida", "Saídas", e.saida.notas.length, ui.lado)}</div></div>` : ""}
      <div class="filtros">
        <div class="abas">${aba("filtro", "todas", "Todas", l.total, ui.filtro)}${aba("filtro", "baixadas", "Baixadas", l.baixadas, ui.filtro)}${aba("filtro", "faltantes", "Faltantes", l.faltam, ui.filtro)}</div>
        <div class="busca-n">
          <select aria-label="Buscar por">${[["numero", "Nº da nota"], ["nome", "Nome"], ["chave", "Chave"]].map(([v, r]) => `<option value="${v}" ${ui.campo === v ? "selected" : ""}>${r}</option>`).join("")}</select>
          <input class="filtro-texto" aria-label="Texto da busca" value="${ui.texto.replace(/"/g, "&quot;")}">
        </div>
      </div>
      <div class="notas">
        <div class="nota-cab"><span>Número</span><span>Emissão</span><span>${ladoAtual() === "entrada" ? "Emitente" : "Destinatário"}</span><span>Chave de acesso</span><span class="val">Valor</span><span>XML</span></div>
        <div class="nota-lista">${linhasNotas(e)}</div>
      </div>
    </div>`;
  }

  function documentos() {
    const e = ui.empresa;
    const antes = tela.querySelector(".d-conteudo")?.scrollTop || 0;
    const sigla = e.nome.split(" ").slice(0, 2).map(p => p[0]).join("");
    tela.innerHTML = `<div class="d">
      <div class="d-lado">
        <div class="d-emp"><div class="linha"><span class="d-sigla serif">${sigla}</span><b>${e.nome}</b></div>
          <div class="cnpj mono">${e.cnpj}</div><span class="etq">${e.regime}</span><span class="etq">BA</span></div>
        <div class="olho">Módulos</div><div class="d-mod">Documentos fiscais</div>
        <button type="button" class="d-voltar" data-a="voltar">‹ Voltar ao Painel</button>
      </div>
      <div class="d-main">
        <div class="d-trilha"><button type="button" data-a="voltar">Escritório</button> &nbsp;/&nbsp; ${e.nome} &nbsp;/&nbsp; <b>Documentos fiscais</b></div>
        <div class="d-conteudo">
          <div class="d-cab">
            <div><div class="olho">Documentos fiscais</div><div class="t serif">Conferência da competência</div>
              <p>As notas da planilha da SEFAZ, lado a lado com os XML já baixados.</p></div>
            <div class="d-botoes">
              <div class="comp claro"><button type="button" data-a="mes" aria-label="Mês anterior">‹</button>
                <span><span class="olho">Competência</span><br><b class="mono">11/2026</b></span>
                <button type="button" data-a="mes" aria-label="Próximo mês">›</button></div>
              <button type="button" class="btn" data-a="mes">Nova competência</button>
              <button type="button" class="btn" data-a="planilhas">Planilhas ▾</button>
              <button type="button" class="btn" data-a="pasta">Abrir pasta</button>
              <button type="button" class="btn verde" data-a="baixar-tudo">Baixar tudo</button>
            </div>
          </div>
          <div class="d-cards">
            ${cartao(e, "entrada", "Entradas", "Notas recebidas de fornecedores")}
            ${cartao(e, "saida", "Saídas", "Notas emitidas pela empresa")}
            ${cartao(e, "todas", "Todas", "Entradas e saídas na mesma conferência")}
          </div>
          ${conferencia(e)}
        </div>
      </div></div>`;
    tela.querySelector(".d-conteudo").scrollTop = antes;
  }

  const desenhar = () => ui.empresa ? documentos() : painel();

  // ---------- janelas das ações ----------
  function opcoesDownload(titulo, legenda, acao) {
    abrirJanela(titulo, `<span class="serif">O que deseja baixar?</span><div class="sub">${legenda}</div>
      <button type="button" class="btn verde cheio" data-a="${acao}" data-notas="1">1 · Todas as bases (planilhas) e notas</button>
      <button type="button" class="btn cheio" data-a="${acao}" data-notas="">2 · Apenas as bases (planilhas)</button>
      <div class="jan-pe"><button type="button" class="btn" data-a="fechar">Cancelar</button></div>`);
  }

  function progresso(passos, fim) {
    abrirJanela("Downloads da SEFAZ", `<div class="prog" aria-live="polite"></div><div class="trilho"><i></i></div>
      <div class="jan-pe" style="justify-content:center"><button type="button" class="btn" data-a="fechar">Cancelar</button></div>`);
    const caixa = camada.querySelector(".prog");
    let i = 0;
    (function proximo() {
      if (i === passos.length) { camada.innerHTML = ""; desenhar(); fim(); return; }
      const p = passos[i++];
      caixa.innerHTML = p.texto;
      depois(p.ms, () => { p.fazer(); desenhar(); proximo(); });
    })();
  }

  // baixa as empresas informadas; comNotas também traz os XML
  function baixar(lista, comNotas) {
    const passos = [];
    lista.forEach((e, i) => {
      ["entrada", "saida"].forEach(tipo => {
        const cabeca = lista.length > 1 ? `Empresa <b>${i + 1}</b> de <b>${lista.length}</b><br>` : "";
        passos.push({
          ms: lista.length > 1 ? 280 : 900,
          texto: `${cabeca}${e.nome}<br><br>Baixando a planilha de ${tipo === "entrada" ? "entrada" : "saída"}...`,
          fazer: () => {
            const novo = e.plano[tipo];
            e[tipo] = novo;
            if (comNotas) novo.notas.forEach(n => n.baixada = true);
          },
        });
      });
    });
    progresso(passos, () => {
      const falhas = lista.filter(e => e.entrada.estado === "falha" || e.saida.estado === "falha");
      if (!falhas.length) { aviso("Download concluído."); return; }
      abrirJanela("Relatório de downloads", `<span class="serif">Empresas que não baixaram</span>
        <div class="sub">Competência 11/2026 · ${falhas.length} pendência(s) em ${lista.length} empresa(s)</div>
        <div class="grade"><table><tr><th>Empresa</th><th>O que</th><th>Motivo</th></tr>
          ${falhas.map(e => `<tr><td>${e.nome}</td><td>Entradas e saídas</td><td>Senha da SEFAZ incorreta.</td></tr>`).join("")}
        </table></div><div class="jan-pe"><button type="button" class="btn" data-a="fechar">Fechar</button></div>`, "media");
    });
  }

  function baixarFaltantes(tipo) {
    const faltam = notasDe(ui.empresa, tipo).filter(n => !n.baixada);
    const passos = faltam.map((n, i) => ({
      ms: 220, texto: `Baixando XML <b>${i + 1}</b> de <b>${faltam.length}</b><br><br>Nota nº ${n.numero}`,
      fazer: () => n.baixada = true,
    }));
    progresso(passos, () => aviso(`${faltam.length} XML baixado(s). Tudo conciliado.`));
  }

  function janelaImportar(situacao) {
    const novas = situacao === "pronta" || situacao === "escolher" ? paraImportar : [];
    const feito = situacao === "importada";
    const linhas = situacao === "escolher" ? [] : (feito ? paraImportar : novas);
    abrirJanela("Importar empresas", `<span class="serif">Importar várias empresas</span>
      <div class="sub">Preencha CNPJ, inscrição estadual, senha da SEFAZ e regime. O restante vem da consulta do CNPJ.</div>
      <div class="p-acoes" style="margin-bottom:8px">
        <button type="button" class="btn" data-a="modelo">1 · Salvar planilha modelo</button>
        <button type="button" class="btn ${situacao === "escolher" ? "verde" : ""}" data-a="escolher">2 · Escolher planilha preenchida</button>
      </div>
      <div class="grade" style="min-height:140px"><table>
        <tr><th>CNPJ</th><th>Senha</th><th>Regime</th><th>Situação</th><th>Razão social</th></tr>
        ${linhas.map(e => `<tr><td>${e.cnpj}</td><td>••••</td><td>${e.regime}</td><td>${feito ? "Importada" : "Pronta"}</td><td>${feito ? e.nome : ""}</td></tr>`).join("")}
      </table></div>
      <div class="jan-pe">
        ${situacao === "pronta" ? '<button type="button" class="btn verde" data-a="confirmar-importar">3 · Importar</button>' : ""}
        <button type="button" class="btn ${feito ? "verde" : ""}" data-a="fechar">${feito ? "Ver no painel" : "Fechar"}</button>
      </div>`, "larga");
  }

  function janelaNota(n) {
    const e = ui.empresa;
    const entrada = n.tipo === "entrada";
    const centavos = Math.round(n.valor * 100);
    const a = Math.round(centavos * 0.55), b = Math.round(centavos * 0.3), c = centavos - a - b;
    const base = n.numero % PRODUTOS.length;
    const itens = [a, b, c].map((v, i) => `<tr><td>${PRODUTOS[(base + i) % PRODUTOS.length]}</td><td>1</td><td>${brl(v / 100)}</td></tr>`).join("");
    abrirJanela(`Nota nº ${n.numero}`, n.baixada ? `<div class="danfe">
        <div class="c2"><section><small>Emitente</small><b>${entrada ? n.nome : e.nome}</b></section>
          <section><small>DANFE · NF-e</small><b>Nº ${n.numero} · Série 1</b></section></div>
        <div><section><small>Chave de acesso</small><b class="mono">${n.chave.replace(/(\d{4})/g, "$1 ")}</b></section></div>
        <div class="c2"><section><small>Destinatário</small><b>${entrada ? e.nome : n.nome}</b></section>
          <section><small>Data de emissão</small><b>${n.data}</b></section></div>
        <div><table><tr><th>Produto</th><th>Qtd.</th><th>Valor</th></tr>${itens}</table></div>
        <div class="c3"><section><small>Situação</small><b>Autorizada</b></section><section><small>XML</small><b class="verde-txt">✓ salvo na pasta</b></section>
          <section><small>Valor total da nota</small><b>${brl(n.valor)}</b></section></div>
        <div><div class="marca-sim">SIMULAÇÃO · SEM VALOR FISCAL</div></div>
      </div><div class="jan-pe"><button type="button" class="btn" data-a="fechar">Fechar</button></div>`
      : `<span class="serif">XML ainda não baixado</span>
        <div class="sub">${n.nome} · ${n.data} · ${brl(n.valor)}</div>
        <button type="button" class="btn verde cheio" data-a="baixar-uma" data-n="${n.chave}">Baixar esta nota</button>
        <div class="jan-pe"><button type="button" class="btn" data-a="fechar">Fechar</button></div>`, n.baixada ? "media" : "");
  }

  function janelaPasta() {
    const e = ui.empresa;
    abrirJanela(`empresas › ${e.nome} › 11-2026`, `<div class="grade"><table>
        <tr><th>Nome</th><th>Tipo</th><th>Conteúdo</th></tr>
        <tr><td>📁 Confronto SEFAZ</td><td>Pasta</td><td>${[e.entrada, e.saida].filter(f => f.estado === "ok").length} planilha(s)</td></tr>
        <tr><td>📁 xml</td><td>Pasta</td><td>${contas(notasDe(e, "todas")).baixadas} arquivo(s)</td></tr>
      </table></div><div class="jan-pe"><button type="button" class="btn" data-a="fechar">Fechar</button></div>`, "media");
  }

  const acharNota = chave => notasDe(ui.empresa, "todas").find(n => n.chave === chave);

  const acoes = {
    abrir: d => { ui.empresa = empresas[d.i]; Object.assign(ui, { conf: null, filtro: "todas", texto: "", lado: "entrada" }); desenhar(); },
    voltar: () => { ui.empresa = null; desenhar(); },
    regime: d => { ui.regime = d.r; desenhar(); },
    conferir: d => { Object.assign(ui, { conf: d.t, filtro: "todas", texto: "", lado: "entrada" }); desenhar();
      const area = tela.querySelector(".d-conteudo"), alvo = tela.querySelector(".conferencia");
      area.scrollTop += alvo.getBoundingClientRect().top - area.getBoundingClientRect().top; },
    "fechar-conf": () => { ui.conf = null; desenhar(); },
    filtro: d => { ui.filtro = d.v; desenhar(); },
    lado: d => { ui.lado = d.v; ui.filtro = "todas"; desenhar(); },
    nota: d => janelaNota(acharNota(d.n)),
    "baixar-uma": d => { const n = acharNota(d.n); n.baixada = true; desenhar(); janelaNota(n); },
    faltantes: d => baixarFaltantes(d.t),
    downloads: () => opcoesDownload("Downloads", `Competência 11/2026 · entradas e saídas de ${empresas.length} empresa(s)`, "rodar-lote"),
    "rodar-lote": d => {
      fecharJanela();
      empresas.forEach(e => { e.entrada = fluxo("nada"); e.saida = fluxo("nada"); });
      ui.regime = "Todos"; ui.busca = ""; desenhar();
      baixar(empresas, !!d.notas);
    },
    "baixar-tudo": () => opcoesDownload("Baixar tudo", "Competência 11/2026 · entradas e saídas", "rodar-um"),
    "rodar-um": d => { fecharJanela(); baixar([ui.empresa], !!d.notas); },
    importar: () => empresas.includes(paraImportar[0]) ? aviso("As 4 empresas de exemplo já foram importadas.") : janelaImportar("escolher"),
    modelo: () => aviso("No programa, aqui você salva a planilha modelo para preencher."),
    escolher: () => janelaImportar("pronta"),
    "confirmar-importar": () => {
      camada.querySelector(".jan-pe").innerHTML = '<span style="margin-right:auto">Consultando os CNPJs...</span>';
      depois(1100, () => {
        empresas.push(...paraImportar);
        empresas.sort((a, b) => a.nome.localeCompare(b.nome));
        ui.regime = "Todos"; desenhar(); janelaImportar("importada");
      });
    },
    nova: () => aviso("Para ver um cadastro nesta simulação, use “Importar empresas”."),
    mes: () => aviso("A simulação tem apenas a competência 11/2026."),
    planilhas: () => aviso("No programa, aqui você abre ou importa a planilha da SEFAZ."),
    pasta: () => janelaPasta(),
    fechar: () => { fecharJanela(); desenhar(); },
  };

  app.addEventListener("click", ev => {
    const alvo = ev.target.closest("[data-a]");
    if (alvo) acoes[alvo.dataset.a]?.(alvo.dataset);
  });
  app.addEventListener("input", ev => {
    if (ev.target.matches(".p-busca")) { ui.busca = ev.target.value; tela.querySelector(".emp-lista").innerHTML = linhasEmpresas(); }
    if (ev.target.matches(".filtro-texto")) { ui.texto = ev.target.value; tela.querySelector(".nota-lista").innerHTML = linhasNotas(ui.empresa); }
  });
  app.addEventListener("change", ev => {
    if (ev.target.matches(".busca-n select")) { ui.campo = ev.target.value; tela.querySelector(".nota-lista").innerHTML = linhasNotas(ui.empresa); }
  });

  // tela cheia (ajuda muito no celular)
  const botaoCheia = document.getElementById("sim-cheia");
  function telaCheia(ligar) {
    janela.classList.toggle("cheia", ligar);
    document.body.classList.toggle("sim-aberta", ligar);
    botaoCheia.textContent = ligar ? "Sair da tela cheia" : "Tela cheia";
  }
  botaoCheia.addEventListener("click", () => telaCheia(!janela.classList.contains("cheia")));
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") telaCheia(false); });
  document.getElementById("sim-reiniciar").addEventListener("click", () => location.reload());

  desenhar();
})();
