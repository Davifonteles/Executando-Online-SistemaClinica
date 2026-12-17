// =====================================================================
// VIEW — telas do sistema (login, área do paciente e área do médico),
// equivalentes às classes Java do pacote View.
// =====================================================================

const app = document.getElementById("app");
let controller;

// ------------------------------------------------------------ utilitários de tela

/** Cria um elemento: h("div.classe", {atributos}, filhos...). Texto é sempre escapado. */
function h(tag, attrs, ...filhos) {
  const [nome, ...classes] = tag.split(".");
  const el = document.createElement(nome || "div");
  if (classes.length) el.className = classes.join(" ");
  if (attrs != null && (typeof attrs !== "object" || attrs instanceof Node || Array.isArray(attrs))) {
    filhos.unshift(attrs);
    attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos.flat(Infinity)) {
    if (f == null || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}

const CORES_AVATAR = ["#0E7C74", "#3B6FB6", "#8A4FB0", "#C0613A", "#2F8F5B", "#B2476E"];

function iniciais(nome) {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0] || "?")[0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

function avatar(nome, tam = 38) {
  let soma = 0;
  for (const ch of nome) soma += ch.codePointAt(0);
  return h("span.avatar", { style: `width:${tam}px;height:${tam}px;font-size:${tam * 0.4}px;background:${CORES_AVATAR[soma % CORES_AVATAR.length]}` }, iniciais(nome));
}

function estrelas(nota, tam = 14) {
  const el = h("span.estrelas", { style: `font-size:${tam}px`, title: `${nota.toFixed(1)} de 5` });
  for (let i = 1; i <= 5; i++) {
    const preench = Math.max(0, Math.min(1, nota - (i - 1)));
    el.append(h("span.estrela", { style: `--p:${preench * 100}%` }, "★"));
  }
  return el;
}

function chip(texto, tipo = "neutro") { return h(`span.chip.${tipo}`, texto); }

function titulo(t, sub) { return h("div.titulo", h("h1", t), sub && h("p", sub)); }

function vazio(t, sub, acao) { return h("div.vazio", h("strong", t), h("p", sub), acao); }

function numero(rotulo, valor, detalhe) {
  return h("div.cartao.numero", h("span.rotulo", rotulo), h("strong", valor), h("span.det", detalhe));
}

function blocoData(dh, destaque) {
  return h("div.bloco-data" + (destaque ? ".destaque" : ""),
    h("span", diaSemanaCurto(dh).toUpperCase()), h("strong", dh.slice(8, 10)), h("span", mesCurto(dh)));
}

function maiuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function resumir(s, max) { return s.length <= max ? s : s.slice(0, max - 1) + "…"; }

function nomePlano(plano) { return plano.toLowerCase() === SEM_PLANO ? "Particular" : plano; }

function logo(tam) {
  return h("span.logo", { style: `width:${tam}px;height:${tam}px` });
}

// ------------------------------------------------------------ diálogo

/** Abre uma janela modal. validar() devolve uma mensagem de erro ou null. */
function dialogo({ titulo: t, subtitulo, corpo, botao, perigo, validar, aoConfirmar }) {
  const erro = h("p.erro");
  const fechar = () => fundo.remove();
  const confirmar = () => {
    const msg = validar ? validar() : null;
    if (msg) { erro.textContent = msg; return; }
    fechar();
    aoConfirmar();
  };
  const fundo = h("div.modal-fundo", { onclick: e => { if (e.target === fundo) fechar(); } },
    h("div.modal", { role: "dialog", "aria-modal": "true" },
      h("h2", t),
      subtitulo && h("p.sub", subtitulo),
      corpo && h("div.modal-corpo", corpo),
      erro,
      h("div.modal-botoes",
        h("button.btn.secundario", { onclick: fechar }, "Voltar"),
        h("button.btn." + (perigo ? "perigo-forte" : "primario"), { onclick: confirmar }, botao))));
  fundo.addEventListener("keydown", e => { if (e.key === "Escape") fechar(); });
  document.body.append(fundo);
  (fundo.querySelector("textarea, input, button.btn.primario, button.btn.perigo-forte") || fundo).focus();
}

// =====================================================================
// LOGIN
// =====================================================================

const OPCAO_SEM_PLANO = "Não tenho (particular)";
const estadoLogin = { modoMedico: false, selecionado: null, mensagem: null, tipoMensagem: "erro", tela: "entrar" };

function mostrarLogin() {
  app.replaceChildren(
    h("div.login",
      apresentacao(),
      h("div.login-centro", h("div.cartao.login-cartao", conteudoLogin()))));
}

function apresentacao() {
  return h("aside.apresentacao",
    h("div",
      logo(56),
      h("h1", "Sistema Clínica"),
      h("p.sub", "Consultas, atendimentos e avaliações num só lugar."),
      h("ul",
        h("li", "Agende com médicos que aceitam seu plano"),
        h("li", "Lista de espera automática quando o dia lota"),
        h("li", "Avalie o atendimento depois da consulta"))));
}

function conteudoLogin() {
  if (estadoLogin.tela === "cadPaciente") return cadastroPaciente();
  if (estadoLogin.tela === "cadMedico") return cadastroMedico();

  const medico = estadoLogin.modoMedico;
  const pessoas = medico
    ? controller.listarMedicos().map(m => ({ nome: m.nome, detalhe: m.especialidade + " · " + (m.planosAceitos.length ? m.planosAceitos.join(", ") : "Só particular") }))
    : controller.listarPacientes().map(p => ({ nome: p.nome, detalhe: p.idade + " anos · " + nomePlano(p.planoSaude) }));
  if (!pessoas.some(p => p.nome === estadoLogin.selecionado)) estadoLogin.selecionado = pessoas[0]?.nome || null;

  const trocar = m => { estadoLogin.modoMedico = m; estadoLogin.selecionado = null; estadoLogin.mensagem = null; mostrarLogin(); };

  return h("div.login-conteudo",
    titulo("Entrar", "Escolha quem está usando o sistema."),
    h("div.segmento",
      h("button" + (!medico ? ".ativo" : ""), { onclick: () => trocar(false) }, "Sou paciente"),
      h("button" + (medico ? ".ativo" : ""), { onclick: () => trocar(true) }, "Sou médico")),
    h("h3.titulo-lista", medico ? "Médicos cadastrados" : "Pacientes cadastrados"),
    h("div.lista-pessoas",
      pessoas.length ? pessoas.map(p =>
        h("button.pessoa" + (p.nome === estadoLogin.selecionado ? ".selecionada" : ""), {
          onclick: () => { estadoLogin.selecionado = p.nome; mostrarLogin(); },
          ondblclick: () => { estadoLogin.selecionado = p.nome; entrar(); },
        }, avatar(p.nome, 36), h("span", h("strong", p.nome), h("small", p.detalhe))))
        : vazio("Ninguém cadastrado ainda", "Use o cadastro abaixo para começar.")),
    h("p.mensagem." + estadoLogin.tipoMensagem, estadoLogin.mensagem || "\u00a0"),
    h("button.btn.primario.grande", { onclick: entrar }, "Entrar"),
    h("p.cadastro", "Não encontrou seu nome? ",
      h("button.link", { onclick: () => { estadoLogin.tela = medico ? "cadMedico" : "cadPaciente"; estadoLogin.mensagem = null; mostrarLogin(); } },
        medico ? "Cadastrar médico" : "Cadastrar paciente")),
    h("div.simulacao",
      h("span.rotulo", "DADOS PARA SIMULAR"),
      h("div.simulacao-botoes",
        h("button.btn.leve.pequeno", { onclick: () => trocarDados("teste") }, "Carregar dados de teste"),
        h("button.btn.secundario.pequeno", { onclick: () => trocarDados("exemplo") }, "Dados de exemplo"),
        h("button.btn.perigo.pequeno", { onclick: () => trocarDados("limpar") }, "Limpar dados"))));
}

function trocarDados(tipo) {
  const opcoes = {
    teste: {
      titulo: "Carregar dados de teste?",
      sub: "Cria 5 médicos, 20 pacientes, consultas já realizadas com avaliações, consultas para hoje e para os próximos dias, dias lotados e pacientes na lista de espera. Os dados atuais serão substituídos.",
      botao: "Carregar dados de teste", acao: () => controller.carregarDadosDeTeste(),
      msg: "Dados de teste carregados. Entre como médico ou paciente para simular.",
    },
    exemplo: {
      titulo: "Voltar aos dados de exemplo?",
      sub: "Volta aos 3 médicos e 2 pacientes do projeto original, sem consultas. Os dados atuais serão substituídos.",
      botao: "Usar dados de exemplo", acao: () => controller.restaurarExemplo(),
      msg: "Dados de exemplo restaurados.",
    },
    limpar: {
      titulo: "Limpar todos os dados?",
      sub: "Apaga todos os médicos, pacientes e consultas salvos neste navegador. Depois é só cadastrar do zero.",
      botao: "Limpar dados", perigo: true, acao: () => controller.limparDados(),
      msg: "Todos os dados foram apagados.",
    },
  }[tipo];
  dialogo({
    titulo: opcoes.titulo, subtitulo: opcoes.sub, botao: opcoes.botao, perigo: opcoes.perigo,
    aoConfirmar: () => {
      opcoes.acao();
      estadoLogin.selecionado = null;
      estadoLogin.mensagem = opcoes.msg;
      estadoLogin.tipoMensagem = "ok";
      mostrarLogin();
    },
  });
}

function entrar() {
  if (!estadoLogin.selecionado) {
    estadoLogin.mensagem = "Selecione um nome na lista.";
    estadoLogin.tipoMensagem = "erro";
    mostrarLogin();
    return;
  }
  estadoLogin.mensagem = null;
  if (estadoLogin.modoMedico) {
    if (controller.loginMedico(estadoLogin.selecionado)) mostrarAreaMedico();
  } else if (controller.loginPaciente(estadoLogin.selecionado)) {
    mostrarAreaPaciente();
  }
}

function voltarLogin(selecionar, aviso) {
  estadoLogin.tela = "entrar";
  if (selecionar) estadoLogin.selecionado = selecionar;
  estadoLogin.mensagem = aviso;
  estadoLogin.tipoMensagem = "ok";
  mostrarLogin();
}

function formulario(t, sub, campos, salvar) {
  const erro = h("p.mensagem.erro", "\u00a0");
  const form = h("form.login-conteudo", {
    onsubmit: e => {
      e.preventDefault();
      const msg = salvar();
      if (msg) erro.textContent = msg;
    },
  },
    titulo(t, sub),
    h("div.campos", campos),
    erro,
    h("div.botoes-duplos",
      h("button.btn.secundario.grande", { type: "button", onclick: () => voltarLogin(null, null) }, "Voltar"),
      h("button.btn.primario.grande", { type: "submit" }, "Cadastrar")));
  setTimeout(() => form.querySelector("input")?.focus());
  return form;
}

function campo(rotulo, entrada, dica) {
  return h("label.campo", h("span", rotulo), entrada, dica && h("small", dica));
}

function cadastroPaciente() {
  const nome = h("input", { type: "text", maxlength: 60, autocomplete: "off" });
  const idade = h("input", { type: "number", min: 0, max: 120, value: 30 });
  const plano = h("input", { type: "text", list: "planos-lista", value: OPCAO_SEM_PLANO });
  const lista = h("datalist", { id: "planos-lista" },
    [OPCAO_SEM_PLANO, ...controller.planosConhecidos()].map(p => h("option", { value: p })));
  plano.addEventListener("focus", () => plano.select());

  return formulario("Novo paciente", "Os dados ficam disponíveis para agendar consultas.", [
    campo("Nome", nome),
    campo("Idade", idade),
    campo("Plano de saúde", h("div", plano, lista), "Escolha da lista ou digite o nome do seu plano."),
  ], () => {
    const n = nome.value.trim();
    let pl = plano.value.trim();
    const id = parseInt(idade.value, 10);
    if (!n) { nome.focus(); return "Digite o nome do paciente."; }
    if (controller.listarPacientes().some(x => x.nome.toLowerCase() === n.toLowerCase())) return "Já existe um paciente com esse nome.";
    if (isNaN(id) || id < 0 || id > 120) return "Informe uma idade entre 0 e 120.";
    if (!pl) return "Informe o plano de saúde ou escolha \"Não tenho\".";
    if (pl === OPCAO_SEM_PLANO || pl.toLowerCase() === SEM_PLANO) pl = SEM_PLANO;
    controller.cadastrarPaciente(n, id, pl);
    voltarLogin(n, `Paciente ${n} cadastrado. Agora é só entrar.`);
    return null;
  });
}

function cadastroMedico() {
  const nome = h("input", { type: "text", maxlength: 60, autocomplete: "off" });
  const especialidades = new Set(["Clínico Geral", "Cardiologia", "Dermatologia", "Cirurgia", "Pediatria", "Ortopedia"]);
  controller.listarMedicos().forEach(m => especialidades.add(m.especialidade));
  const esp = h("input", { type: "text", list: "esp-lista", value: "Clínico Geral" });
  esp.addEventListener("focus", () => esp.select());
  const listaEsp = h("datalist", { id: "esp-lista" }, [...especialidades].map(e => h("option", { value: e })));

  const caixas = controller.planosConhecidos().map(p => h("input", { type: "checkbox", value: p }));
  const outros = h("input", { type: "text", placeholder: "Ex.: Amil, Bradesco" });

  return formulario("Novo médico", "Pacientes sem plano são atendidos por todos os médicos.", [
    campo("Nome", nome),
    campo("Especialidade", h("div", esp, listaEsp)),
    h("div.campo",
      h("span", "Planos aceitos"),
      h("div.caixas", caixas.map(c => h("label.caixa", c, c.value)))),
    campo("Outros planos (separados por vírgula)", outros),
  ], () => {
    const n = nome.value.trim();
    const e = esp.value.trim();
    if (!n) { nome.focus(); return "Digite o nome do médico."; }
    if (controller.listarMedicos().some(x => x.nome.toLowerCase() === n.toLowerCase())) return "Já existe um médico com esse nome.";
    if (!e) return "Informe a especialidade.";
    const lista = caixas.filter(c => c.checked).map(c => c.value);
    outros.value.split(",").map(s => s.trim()).filter(Boolean).forEach(o => { if (!lista.includes(o)) lista.push(o); });
    controller.cadastrarMedico(n, e, lista);
    voltarLogin(n, `Médico ${n} cadastrado. Agora é só entrar.`);
    return null;
  });
}

// =====================================================================
// ESTRUTURA DAS ÁREAS (AreaBase)
// =====================================================================

class AreaBase {
  constructor(nome, detalhe, papel) {
    this.paginas = new Map();
    this.atual = null;
    this.menu = h("nav.menu");
    this.aviso = h("div.aviso", { hidden: true });
    this.conteudo = h("div.conteudo");
    this.timerAviso = null;

    app.replaceChildren(
      h("div.area",
        h("header.barra-topo",
          h("div.marca", logo(28), h("span", "Sistema Clínica")),
          h("div.usuario",
            h("div.usuario-textos", h("strong", nome), h("small", papel + " · " + detalhe)),
            avatar(nome, 38),
            h("button.btn.secundario.pequeno", { onclick: () => { controller.logout(); mostrarLogin(); } }, "Sair"))),
        h("div.area-corpo",
          this.menu,
          h("main.centro", this.aviso, this.conteudo))));
  }

  pagina(id, rotulo, fabrica) {
    const item = h("button.item-menu", { onclick: () => this.abrir(id) }, rotulo);
    this.paginas.set(id, { fabrica, item });
    this.menu.append(item);
  }

  abrir(id) {
    this.atual = id;
    for (const [k, { item }] of this.paginas) item.classList.toggle("selecionado", k === id);
    this.conteudo.replaceChildren(this.paginas.get(id).fabrica());
  }

  atualizar() { if (this.atual) this.abrir(this.atual); }

  avisar(mensagem, tipo = "ok") {
    this.aviso.className = "aviso " + tipo;
    this.aviso.textContent = mensagem;
    this.aviso.hidden = false;
    clearTimeout(this.timerAviso);
    this.timerAviso = setTimeout(() => { this.aviso.hidden = true; }, 6000);
  }
}

// =====================================================================
// ÁREA DO PACIENTE
// =====================================================================

class AreaPaciente extends AreaBase {
  constructor() {
    const p = controller.getPacienteLogado();
    super(p.nome, nomePlano(p.planoSaude), "Paciente");
    this.paciente = p;
    this.medicoEscolhido = null;
    this.horarioEscolhido = null;
    this.busca = "";
    this.pagina("consultas", "Minhas consultas", () => this.paginaConsultas());
    this.pagina("agendar", "Agendar consulta", () => this.paginaAgendar());
    this.abrir("consultas");
  }

  // ------------------------------------------------ minhas consultas
  paginaConsultas() {
    const s = controller.sistema;
    const futuras = ordenar(s.getConsultasFuturasDoPaciente(), false);
    const realizadas = ordenar(s.getConsultasRealizadasDoPaciente(), true);
    const espera = ordenar(s.getEsperaDoPaciente(), false);
    const semNota = realizadas.filter(c => c.avaliacao == null).length;
    const primeiroNome = this.paciente.nome.split(/\s+/)[0];

    return h("div.pagina",
      h("div.topo-pagina",
        titulo("Olá, " + primeiroNome, "Acompanhe suas consultas e avalie os atendimentos."),
        h("button.btn.primario", { onclick: () => this.abrir("agendar") }, "+ Agendar consulta")),
      h("div.resumo",
        numero("PRÓXIMAS", futuras.length, "consultas agendadas"),
        numero("REALIZADAS", realizadas.length, "atendimentos concluídos"),
        numero("PARA AVALIAR", semNota, semNota === 1 ? "consulta sem nota" : "consultas sem nota")),
      h("h2.secao", "Próximas consultas"),
      futuras.length ? futuras.map(c => this.linhaFutura(c))
        : vazio("Nenhuma consulta agendada", "Escolha um médico e um horário para marcar.",
          h("button.btn.leve", { onclick: () => this.abrir("agendar") }, "Agendar agora")),
      espera.length > 0 && [
        h("h2.secao", "Lista de espera"),
        espera.map(c => h("div.cartao.linha",
          blocoData(c.dataHora, false),
          h("div.textos", h("strong", c.medico.nome + "  ·  " + c.medico.especialidade),
            h("small", maiuscula(diaLongo(c.dataHora)) + " · se alguém cancelar nesse dia, a vaga é sua.")),
          h("div.direita", chip("Na lista de espera", "espera")))),
      ],
      h("h2.secao", "Consultas realizadas"),
      realizadas.length ? realizadas.map(c => this.linhaRealizada(c))
        : vazio("Nenhuma consulta realizada ainda", "Depois do atendimento, ela aparece aqui para você avaliar."));
  }

  linhaFutura(c) {
    const m = c.medico;
    return h("div.cartao.linha",
      blocoData(c.dataHora, true),
      h("div.textos",
        h("strong", formatarHora(c.dataHora) + "  ·  " + m.nome),
        h("small", m.especialidade + "  ·  " + diaLongo(c.dataHora))),
      h("div.direita",
        semPlano(this.paciente) ? chip("Particular · " + dinheiro(valorParticular(m))) : chip("Pelo plano " + this.paciente.planoSaude, "ok"),
        h("button.btn.perigo.pequeno", { onclick: () => this.cancelar(c) }, "Cancelar")));
  }

  linhaRealizada(c) {
    const valor = c.valorCobrado || 0;
    return h("div.cartao.linha",
      blocoData(c.dataHora, false),
      h("div.textos",
        h("strong", c.medico.nome + "  ·  " + c.medico.especialidade),
        h("small", c.descricao && c.descricao.trim() ? c.descricao : "Sem descrição"),
        h("div", valor > 0 ? chip("Pago " + dinheiro(valor)) : chip("Coberto pelo plano", "ok"))),
      h("div.direita.coluna",
        c.avaliacao != null
          ? [estrelas(c.avaliacao, 18), c.comentario && h("small.comentario", { title: c.comentario }, "“" + resumir(c.comentario, 34) + "”")]
          : h("button.btn.leve.pequeno", { onclick: () => this.avaliar(c) }, "Avaliar atendimento")));
  }

  cancelar(c) {
    const quando = diaLongo(c.dataHora) + " às " + formatarHora(c.dataHora);
    dialogo({
      titulo: "Cancelar consulta?",
      subtitulo: c.medico.nome + " · " + quando,
      botao: "Cancelar consulta",
      perigo: true,
      aoConfirmar: () => {
        const r = controller.cancelarConsulta(c.dataHora);
        if (r.erro) this.avisar("Não foi possível cancelar essa consulta.", "erro");
        else this.avisar("Consulta de " + quando + " cancelada.", "ok");
        this.atualizar();
      },
    });
  }

  avaliar(c) {
    let nota = 0;
    const botoes = [1, 2, 3, 4, 5].map(n => h("button.estrela-btn", { type: "button", "aria-label": n + " estrela(s)", onclick: () => { nota = n; pintar(); } }, "★"));
    const pintar = () => botoes.forEach((b, i) => b.classList.toggle("ativa", i < nota));
    const comentario = h("textarea", { rows: 4, maxlength: 500 });
    dialogo({
      titulo: "Avaliar atendimento",
      subtitulo: c.medico.nome + " · " + formatarDataHora(c.dataHora),
      corpo: [h("label.campo", h("span", "Sua nota"), h("div.escolha-estrelas", botoes)),
        h("label.campo", h("span", "Comentário (opcional)"), comentario)],
      botao: "Enviar avaliação",
      validar: () => (nota < 1 ? "Escolha de 1 a 5 estrelas." : null),
      aoConfirmar: () => {
        const texto = comentario.value.trim();
        const erro = controller.avaliarConsulta(c.dataHora, nota, texto || null);
        if (erro) this.avisar("Não foi possível registrar a avaliação.", "erro");
        else this.avisar(`Obrigado! Sua avaliação de ${nota} estrela(s) foi registrada.`, "ok");
        this.atualizar();
      },
    });
  }

  // ------------------------------------------------ agendar
  paginaAgendar() {
    const p = this.paciente;
    if (!this.medicoEscolhido || !controller.atende(this.medicoEscolhido, p)) {
      this.medicoEscolhido = controller.listarMedicos().find(m => controller.atende(m, p)) || null;
      this.horarioEscolhido = null;
    }
    const lista = h("div.lista-medicos");
    const detalhe = h("div.detalhe-medico");
    const busca = h("input", { type: "search", placeholder: "Buscar por nome ou especialidade", value: this.busca });
    const redesenhar = () => {
      this.preencherLista(lista, redesenhar);
      detalhe.replaceChildren(this.detalheMedico(redesenhar));
    };
    busca.addEventListener("input", () => { this.busca = busca.value; this.preencherLista(lista, redesenhar); });
    redesenhar();

    return h("div.pagina.agendar",
      h("div.agendar-esquerda",
        titulo("Agendar consulta", "Escolha o médico e depois o horário."),
        h("label.campo", h("span", "Buscar por nome ou especialidade"), busca),
        lista),
      detalhe);
  }

  preencherLista(lista, redesenhar) {
    const termo = this.busca.trim().toLowerCase();
    const compativeis = [], outros = [];
    for (const m of controller.listarMedicos()) {
      const combina = !termo || m.nome.toLowerCase().includes(termo) || m.especialidade.toLowerCase().includes(termo);
      if (combina) (controller.atende(m, this.paciente) ? compativeis : outros).push(m);
    }
    lista.replaceChildren(
      ...compativeis.map(m => this.cartaoMedico(m, true, redesenhar)),
      ...(outros.length ? [h("h2.secao", "Não aceitam " + this.paciente.planoSaude), ...outros.map(m => this.cartaoMedico(m, false, redesenhar))] : []),
      ...(!compativeis.length && !outros.length ? [vazio("Nenhum médico encontrado", "Tente outro nome ou especialidade.")] : []));
  }

  cartaoMedico(m, disponivel, redesenhar) {
    const p = this.paciente;
    const avaliadas = controller.avaliacoesDe(m);
    const c = h("button.cartao.cartao-medico" + (m === this.medicoEscolhido ? ".escolhido" : "") + (!disponivel ? ".indisponivel" : ""), {
      title: disponivel ? null : "Este médico não atende o seu plano de saúde.",
      disabled: !disponivel,
      onclick: () => {
        if (this.medicoEscolhido !== m) {
          this.medicoEscolhido = m;
          this.horarioEscolhido = null;
          redesenhar();
        }
      },
    },
      avatar(m.nome, 42),
      h("span.textos",
        h("strong", m.nome),
        h("small", m.especialidade),
        avaliadas.length
          ? h("span.nota", estrelas(media(avaliadas), 13), h("b", `${media(avaliadas).toFixed(1).replace(".", ",")} (${avaliadas.length})`))
          : h("small", "Sem avaliações"),
        h("span", !disponivel ? chip("Não aceita " + p.planoSaude, "perigo")
          : semPlano(p) ? chip("Particular · " + dinheiro(valorParticular(m)))
            : chip("Aceita " + p.planoSaude, "ok"))));
    return c;
  }

  detalheMedico(redesenhar) {
    const m = this.medicoEscolhido;
    const p = this.paciente;
    if (!m) return vazio("Nenhum médico disponível", "Não há médicos cadastrados que aceitem o seu plano.");
    const avaliadas = ordenar(controller.avaliacoesDe(m), true);

    let resumo, botaoTexto = "Confirmar agendamento", lotado = false;
    if (!this.horarioEscolhido) {
      resumo = [h("strong.suave", "Nenhum horário escolhido"), h("small", "Clique em um horário livre acima.")];
    } else {
      lotado = controller.consultasNoDia(m, this.horarioEscolhido) >= LIMITE_POR_DIA;
      const valor = semPlano(p) ? "Particular: " + dinheiro(valorParticular(m)) : "Coberto pelo plano " + p.planoSaude;
      resumo = [h("strong", maiuscula(diaLongo(this.horarioEscolhido)) + " às " + formatarHora(this.horarioEscolhido)),
        lotado ? h("small.espera", "Dia lotado: você entrará na lista de espera.") : h("small", valor)];
      if (lotado) botaoTexto = "Entrar na lista de espera";
    }

    return h("div.cartao.detalhe",
      h("div.cabecalho-medico",
        avatar(m.nome, 56),
        h("div.textos",
          h("h2", m.nome),
          h("small", m.especialidade),
          h("div.chips", m.planosAceitos.length ? m.planosAceitos.map(pl => chip(pl, "primario")) : chip("Só particular"))),
        avaliadas.length > 0 && h("div.nota-grande",
          h("strong", media(avaliadas).toFixed(1).replace(".", ",")),
          estrelas(media(avaliadas), 14),
          h("small", avaliadas.length + (avaliadas.length === 1 ? " avaliação" : " avaliações")))),
      avaliadas.length > 0 && h("div.ultimas",
        h("span.rotulo", "ÚLTIMAS AVALIAÇÕES"),
        avaliadas.slice(0, 3).map(a => h("div.linha-avaliacao", estrelas(a.avaliacao, 12),
          h("span", a.comentario && a.comentario.trim() ? "“" + resumir(a.comentario, 60) + "”" : "(sem comentário)")))),
      h("h3", "Escolha um horário"),
      this.gradeHorarios(m, redesenhar),
      h("div.chips.legenda", chip("Livre", "primario"), chip("Dia lotado: lista de espera", "espera"), chip("Ocupado")),
      h("div.rodape-agendar",
        h("div.resumo-agendar", resumo),
        h("button.btn.primario.grande", { disabled: !this.horarioEscolhido, onclick: () => this.confirmarAgendamento() }, botaoTexto)));
  }

  gradeHorarios(m, redesenhar) {
    return h("div.grade",
      proximosDiasUteis().map(dia => {
        const ref = montarDataHora(dia, 0);
        const lotado = controller.consultasNoDia(m, ref) >= LIMITE_POR_DIA;
        return h("div.dia",
          h("div.dia-cab", h("strong", diaSemanaCurto(ref)), h("small", diaMes(ref))),
          HORAS.map(hora => {
            const horario = montarDataHora(dia, hora);
            const ocupado = controller.ocupado(m, horario);
            const classes = ".horario" + (ocupado ? ".ocupado" : "") + (lotado ? ".lotado" : "") + (horario === this.horarioEscolhido ? ".escolhido" : "");
            return h("button" + classes, {
              disabled: ocupado,
              title: ocupado ? "Horário já ocupado" : lotado ? "Este dia já tem 3 consultas: o agendamento vai para a lista de espera" : null,
              onclick: () => { this.horarioEscolhido = horario; redesenhar(); },
            }, formatarHora(horario));
          }));
      }));
  }

  confirmarAgendamento() {
    const m = this.medicoEscolhido, horario = this.horarioEscolhido;
    if (!m || !horario) return;
    const quando = diaLongo(horario) + " às " + formatarHora(horario);
    const r = controller.agendarConsulta(m.nome, horario);
    this.horarioEscolhido = null;
    if (r === "agendada") {
      this.avisar(`Consulta com ${m.nome} agendada para ${quando}.`, "ok");
      this.abrir("consultas");
    } else if (r === "espera") {
      this.avisar(`O dia está lotado: você entrou na lista de espera de ${m.nome}. Se alguém cancelar nesse dia, a vaga é sua.`, "espera");
      this.atualizar();
    } else {
      this.avisar(`Não foi possível agendar com ${m.nome}. ${r}`, "erro");
      this.atualizar();
    }
  }
}

// =====================================================================
// ÁREA DO MÉDICO
// =====================================================================

class AreaMedico extends AreaBase {
  constructor() {
    const m = controller.getMedicoLogado();
    super(m.nome, m.especialidade, "Médico");
    this.medico = m;
    this.pagina("agenda", "Agenda", () => this.paginaAgenda());
    this.pagina("atendimentos", "Atendimentos", () => this.paginaAtendimentos());
    this.pagina("avaliacoes", "Avaliações", () => this.paginaAvaliacoes());
    this.abrir("agenda");
  }

  // ------------------------------------------------ agenda
  paginaAgenda() {
    const pendentes = ordenar(controller.sistema.getConsultasPendentesDoMedico(), false);
    const avaliadas = controller.sistema.getAvaliacoesRecebidas();
    const hojeTxt = montarDataHora(new Date(), 0);
    const hoje = pendentes.filter(c => mesmoDia(c.dataHora, hojeTxt)).length;

    const blocos = [];
    let diaAtual = null;
    for (const c of pendentes) {
      if (!diaAtual || !mesmoDia(c.dataHora, diaAtual)) {
        diaAtual = c.dataHora;
        blocos.push(h("h2.secao", diaLongo(c.dataHora)));
      }
      blocos.push(this.linhaAgenda(c));
    }

    return h("div.pagina",
      titulo("Agenda", "Consultas marcadas com você que ainda não foram realizadas."),
      h("div.resumo",
        numero("PENDENTES", pendentes.length, "consultas a realizar"),
        numero("HOJE", hoje, hoje === 1 ? "consulta hoje" : "consultas hoje"),
        numero("SUA NOTA", avaliadas.length ? media(avaliadas).toFixed(1).replace(".", ",") : "–",
          avaliadas.length ? avaliadas.length + " avaliação(ões)" : "sem avaliações ainda")),
      pendentes.length ? blocos : vazio("Agenda livre", "Nenhuma consulta pendente no momento."));
  }

  linhaAgenda(c) {
    const p = c.paciente;
    return h("div.cartao.linha",
      h("div.hora-agenda", formatarHora(c.dataHora)),
      avatar(p.nome, 40),
      h("div.textos",
        h("strong", p.nome),
        h("div.chips", h("small", p.idade + " anos"),
          semPlano(p) ? chip("Particular · " + dinheiro(valorParticular(this.medico))) : chip("Plano " + p.planoSaude, "ok"))),
      h("div.direita", h("button.btn.primario.pequeno", { onclick: () => this.realizar(c) }, "Realizar consulta")));
  }

  realizar(c) {
    const p = c.paciente;
    const descricao = h("textarea", { rows: 5, maxlength: 1000 });
    const valor = semPlano(p) ? valorParticular(this.medico) : 0;
    dialogo({
      titulo: "Realizar consulta",
      subtitulo: p.nome + " · " + formatarDataHora(c.dataHora),
      corpo: [
        h("label.campo", h("span", "Descrição do atendimento"), descricao),
        valor > 0 ? h("div.cobranca.espera", "Paciente particular: cobrar " + dinheiro(valor))
          : h("div.cobranca.ok", "Coberto pelo plano " + p.planoSaude),
      ],
      botao: "Concluir atendimento",
      validar: () => (!descricao.value.trim() ? "Escreva uma descrição do atendimento." : null),
      aoConfirmar: () => {
        const r = controller.realizarConsulta(c.dataHora, descricao.value.trim());
        if (r.erro) this.avisar("Não foi possível concluir a consulta.", "erro");
        else this.avisar(valor > 0
          ? `Consulta de ${p.nome} concluída. Valor a cobrar: ${dinheiro(valor)}.`
          : `Consulta de ${p.nome} concluída. Coberta pelo plano ${p.planoSaude}.`, "ok");
        this.atualizar();
      },
    });
  }

  // ------------------------------------------------ atendimentos
  paginaAtendimentos() {
    const feitas = ordenar(controller.todas().filter(c => c.medico === this.medico && c.realizada), true);
    const total = feitas.reduce((s, c) => s + (c.valorCobrado || 0), 0);
    const porPlano = feitas.filter(c => !c.valorCobrado).length;

    return h("div.pagina",
      h("div.topo-pagina",
        titulo("Atendimentos", "Consultas que você já realizou."),
        h("button.btn.secundario", {
          title: "Baixa todas as consultas realizadas da clínica num arquivo .csv",
          onclick: () => { controller.exportarConsultas(); this.avisar("Arquivo consultas_realizadas.csv baixado.", "ok"); },
        }, "Exportar CSV")),
      h("div.resumo",
        numero("REALIZADAS", feitas.length, "atendimentos no total"),
        numero("PARTICULARES", dinheiro(total), "valor cobrado de quem não tem plano"),
        numero("PELO PLANO", porPlano, "atendimentos cobertos")),
      feitas.length === 0 ? vazio("Nenhum atendimento ainda", "As consultas realizadas aparecem aqui.")
        : h("div.cartao.tabela-cartao",
          h("table.tabela",
            h("thead", h("tr", ["Data", "Paciente", "Descrição", "Valor", "Nota"].map(t => h("th", t)))),
            h("tbody", feitas.map(c => h("tr",
              h("td", formatarDataHora(c.dataHora)),
              h("td", c.paciente.nome),
              h("td.desc", { title: c.descricao || "" }, c.descricao || ""),
              h("td", c.valorCobrado > 0 ? dinheiro(c.valorCobrado) : "Plano"),
              h("td", c.avaliacao != null ? estrelas(c.avaliacao, 13) : h("small", "sem nota"))))))));
  }

  // ------------------------------------------------ avaliações
  paginaAvaliacoes() {
    const avaliadas = ordenar(controller.sistema.getAvaliacoesRecebidas(), true);
    if (!avaliadas.length) {
      return h("div.pagina",
        titulo("Avaliações", "O que os pacientes acharam dos seus atendimentos."),
        vazio("Nenhuma avaliação recebida", "Os pacientes podem avaliar depois que a consulta é realizada."));
    }
    const m = media(avaliadas);
    return h("div.pagina",
      titulo("Avaliações", "O que os pacientes acharam dos seus atendimentos."),
      h("div.cartao.resumo-avaliacoes",
        h("div.media",
          h("strong", m.toFixed(1).replace(".", ",")),
          estrelas(m, 20),
          h("small", avaliadas.length + (avaliadas.length === 1 ? " avaliação" : " avaliações"))),
        h("div.barras", [5, 4, 3, 2, 1].map(n => {
          const qtd = avaliadas.filter(c => c.avaliacao === n).length;
          return h("div.barra", h("b", n + " ★"),
            h("span.trilho", h("span.preenchido", { style: `width:${(qtd / avaliadas.length) * 100}%` })),
            h("small", qtd));
        }))),
      h("h2.secao", "Comentários"),
      avaliadas.map(c => h("div.cartao.linha",
        avatar(c.paciente.nome, 40),
        h("div.textos",
          h("div.chips", h("strong", c.paciente.nome), estrelas(c.avaliacao, 14), h("small", formatarDataHora(c.dataHora))),
          h("p" + (c.comentario ? "" : ".suave"), c.comentario && c.comentario.trim() ? c.comentario : "Sem comentário.")))));
  }
}

// ------------------------------------------------------------ navegação (JanelaPrincipal)

function mostrarAreaPaciente() { new AreaPaciente(); }
function mostrarAreaMedico() { new AreaMedico(); }

// ------------------------------------------------------------ início (Main)
controller = new SistemaController(carregarSistema());
mostrarLogin();
