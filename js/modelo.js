// =====================================================================
// MODEL — mesma lógica das classes Java (Medico, Paciente, Consulta e
// SistemaConsultaMedica), agora em JavaScript para rodar no navegador.
// Os dados ficam salvos no localStorage do navegador.
// =====================================================================

const SEM_PLANO = "não tenho";
const LIMITE_POR_DIA = 3;
const HORAS = [9, 11, 13, 15, 17];
const CHAVE_ARMAZENAMENTO = "sistemaClinica.dados.v1";

class Medico {
  constructor(nome, especialidade, planosAceitos) {
    this.nome = nome;
    this.especialidade = especialidade;
    this.planosAceitos = planosAceitos || [];
  }
}

class Paciente {
  constructor(nome, idade, planoSaude) {
    this.nome = nome;
    this.idade = idade;
    this.planoSaude = planoSaude;
  }
}

/** Data/hora guardada como texto "AAAA-MM-DDTHH:MM" (sem fuso), igual a um LocalDateTime. */
class Consulta {
  constructor(medico, paciente, dataHora) {
    this.medico = medico;
    this.paciente = paciente;
    this.dataHora = dataHora;
    this.realizada = false;
    this.descricao = null;
    this.valorCobrado = null;
    this.avaliacao = null;
    this.comentario = null;
  }

  realizarConsulta(descricao, valor) {
    this.realizada = true;
    this.descricao = descricao;
    this.valorCobrado = semPlano(this.paciente) ? valor : 0;
  }

  avaliar(nota, comentario) {
    if (nota >= 1 && nota <= 5) {
      this.avaliacao = nota;
      this.comentario = comentario;
    }
  }
}

function semPlano(paciente) {
  return paciente.planoSaude.toLowerCase() === SEM_PLANO;
}

function mesmoDia(a, b) {
  return a.slice(0, 10) === b.slice(0, 10);
}

/** Valor cobrado de quem não tem plano (mesma tabela do Java). */
function valorParticular(medico) {
  switch (medico.especialidade.toLowerCase()) {
    case "cardiologia": return 300;
    case "dermatologia": return 200;
    case "clínico geral": return 150;
    default: return 250;
  }
}

class SistemaConsultaMedica {
  constructor() {
    this.medicos = [];
    this.pacientes = [];
    this.consultas = [];
    this.listaEspera = [];
    this.medicoLogado = null;
    this.pacienteLogado = null;
  }

  // ------------------------------------------------------------ auxiliares
  getAvaliacoesMedico(medico) {
    return this.consultas.filter(c => c.medico === medico && c.avaliacao != null).map(c => c.avaliacao);
  }

  contarConsultasDoMedicoNoDia(medico, dataHora) {
    return this.consultas.filter(c => c.medico === medico && mesmoDia(c.dataHora, dataHora)).length;
  }

  // ------------------------------------------------------------ login
  loginMedico(nome) {
    const m = this.medicos.find(x => x.nome.toLowerCase() === nome.toLowerCase());
    if (!m) return false;
    this.medicoLogado = m;
    this.pacienteLogado = null;
    return true;
  }

  loginPaciente(nome) {
    const p = this.pacientes.find(x => x.nome.toLowerCase() === nome.toLowerCase());
    if (!p) return false;
    this.pacienteLogado = p;
    this.medicoLogado = null;
    return true;
  }

  logout() {
    this.medicoLogado = null;
    this.pacienteLogado = null;
  }

  adicionarMedico(m) { this.medicos.push(m); }
  adicionarPaciente(p) { this.pacientes.push(p); }

  // ------------------------------------------------------------ agendar
  /** Retorna "agendada", "espera" ou uma mensagem de erro. */
  agendarConsulta(nomeMedico, dataHora) {
    const paciente = this.pacienteLogado;
    if (!paciente) return "Você precisa estar logado como paciente.";
    const medico = this.medicos.find(m => m.nome.toLowerCase() === nomeMedico.toLowerCase());
    if (!medico) return "Médico não encontrado.";
    if (!semPlano(paciente) && !medico.planosAceitos.includes(paciente.planoSaude)) {
      return "Este médico não aceita seu plano de saúde.";
    }
    const nova = new Consulta(medico, paciente, dataHora);
    if (this.contarConsultasDoMedicoNoDia(medico, dataHora) < LIMITE_POR_DIA) {
      this.consultas.push(nova);
      return "agendada";
    }
    this.listaEspera.push(nova);
    return "espera";
  }

  // ------------------------------------------------------------ cancelar
  /** Retorna null se deu certo, ou a mensagem de erro. Se alguém sair da lista de espera, devolve {promovido}. */
  cancelarConsulta(dataHora) {
    const paciente = this.pacienteLogado;
    if (!paciente) return { erro: "Você precisa estar logado como paciente." };
    const c = this.consultas.find(x => x.paciente === paciente && x.dataHora === dataHora);
    if (!c) return { erro: "Consulta não encontrada." };
    if (c.realizada) return { erro: "Consulta já realizada. Não pode ser cancelada." };

    this.consultas.splice(this.consultas.indexOf(c), 1);

    // Verifica se há alguém na lista de espera para esse médico e dia
    const espera = this.listaEspera.find(e => e.medico === c.medico && mesmoDia(e.dataHora, c.dataHora));
    if (espera) {
      this.consultas.push(new Consulta(c.medico, espera.paciente, c.dataHora));
      this.listaEspera.splice(this.listaEspera.indexOf(espera), 1);
      return { promovido: espera.paciente };
    }
    return {};
  }

  // ------------------------------------------------------------ realizar
  realizarConsulta(dataHora, descricao) {
    const medico = this.medicoLogado;
    if (!medico) return { erro: "Você precisa estar logado como médico." };
    const c = this.consultas.find(x => x.medico === medico && x.dataHora === dataHora);
    if (!c) return { erro: "Consulta não encontrada." };
    if (c.realizada) return { erro: "Consulta já foi realizada." };
    const valor = semPlano(c.paciente) ? valorParticular(medico) : 0;
    c.realizarConsulta(descricao, valor);
    return { valor };
  }

  // ------------------------------------------------------------ avaliar
  avaliarConsulta(dataHora, nota, comentario) {
    const paciente = this.pacienteLogado;
    if (!paciente) return "Você precisa estar logado como paciente.";
    const c = this.consultas.find(x => x.paciente === paciente && x.dataHora === dataHora);
    if (!c) return "Consulta não encontrada.";
    if (!c.realizada) return "A consulta ainda não foi realizada.";
    c.avaliar(nota, comentario);
    return null;
  }

  // ------------------------------------------------------------ listagens
  getConsultasFuturasDoPaciente() {
    return this.consultas.filter(c => c.paciente === this.pacienteLogado && !c.realizada);
  }
  getConsultasRealizadasDoPaciente() {
    return this.consultas.filter(c => c.paciente === this.pacienteLogado && c.realizada);
  }
  getEsperaDoPaciente() {
    return this.listaEspera.filter(c => c.paciente === this.pacienteLogado);
  }
  getConsultasPendentesDoMedico() {
    return this.consultas.filter(c => c.medico === this.medicoLogado && !c.realizada);
  }
  getAvaliacoesRecebidas() {
    return this.consultas.filter(c => c.medico === this.medicoLogado && c.realizada && c.avaliacao != null);
  }

  // ------------------------------------------------------------ exportação (ArquivoUtils)
  gerarCsvConsultasRealizadas() {
    const linhas = ["DataHora,Medico,Paciente,Valor,Avaliacao,Comentario"];
    for (const c of this.consultas) {
      if (!c.realizada) continue;
      const valor = (c.valorCobrado || 0).toFixed(2);
      const nota = c.avaliacao != null ? String(c.avaliacao) : "Sem nota";
      const com = c.comentario != null ? c.comentario : "Sem comentário";
      linhas.push([formatarDataHora(c.dataHora), c.medico.nome, c.paciente.nome, valor, nota, com]
        .map(csvCampo).join(","));
    }
    return linhas.join("\n") + "\n";
  }

  // ------------------------------------------------------------ salvar / carregar
  paraJSON() {
    const ref = c => ({
      medico: c.medico.nome, paciente: c.paciente.nome, dataHora: c.dataHora,
      realizada: c.realizada, descricao: c.descricao, valorCobrado: c.valorCobrado,
      avaliacao: c.avaliacao, comentario: c.comentario,
    });
    return {
      medicos: this.medicos,
      pacientes: this.pacientes,
      consultas: this.consultas.map(ref),
      listaEspera: this.listaEspera.map(ref),
    };
  }

  static deJSON(dados) {
    const s = new SistemaConsultaMedica();
    s.medicos = dados.medicos.map(m => new Medico(m.nome, m.especialidade, m.planosAceitos));
    s.pacientes = dados.pacientes.map(p => new Paciente(p.nome, p.idade, p.planoSaude));
    const montar = d => {
      const medico = s.medicos.find(m => m.nome === d.medico);
      const paciente = s.pacientes.find(p => p.nome === d.paciente);
      if (!medico || !paciente) return null;
      const c = new Consulta(medico, paciente, d.dataHora);
      Object.assign(c, {
        realizada: d.realizada, descricao: d.descricao, valorCobrado: d.valorCobrado,
        avaliacao: d.avaliacao, comentario: d.comentario,
      });
      return c;
    };
    s.consultas = dados.consultas.map(montar).filter(Boolean);
    s.listaEspera = dados.listaEspera.map(montar).filter(Boolean);
    return s;
  }
}

function csvCampo(v) {
  const s = String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/** Mesmos dados de exemplo do Main.java. */
function sistemaDeExemplo() {
  const s = new SistemaConsultaMedica();
  s.adicionarMedico(new Medico("Davi", "Cirurgia", ["Unimed", "Hapvida"]));
  s.adicionarMedico(new Medico("Ana", "Dermatologia", ["Hapvida"]));
  s.adicionarMedico(new Medico("Paulo", "Clínico Geral", ["Unimed"]));
  s.adicionarPaciente(new Paciente("Maria", 30, SEM_PLANO));
  s.adicionarPaciente(new Paciente("Fernanda", 22, "Hapvida"));
  return s;
}

function carregarSistema() {
  try {
    const texto = localStorage.getItem(CHAVE_ARMAZENAMENTO);
    if (texto) return SistemaConsultaMedica.deJSON(JSON.parse(texto));
  } catch (e) {
    console.warn("Não foi possível ler os dados salvos; usando dados de teste.", e);
  }
  // primeira vez neste navegador: já começa com os dados de teste
  return sistemaDeTeste();
}

function salvarSistema(sistema) {
  try {
    localStorage.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(sistema.paraJSON()));
  } catch (e) {
    console.warn("Não foi possível salvar os dados.", e);
  }
}

// ------------------------------------------------------------ datas
const DIAS_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function paraDate(dataHora) {
  const [d, h] = dataHora.split("T");
  const [a, m, dia] = d.split("-").map(Number);
  const [hh, mm] = (h || "00:00").split(":").map(Number);
  return new Date(a, m - 1, dia, hh, mm);
}
function doisDigitos(n) { return String(n).padStart(2, "0"); }
function montarDataHora(data, hora) {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}T${doisDigitos(hora)}:00`;
}
function formatarHora(dh) { return dh.slice(11, 16); }
function formatarDataHora(dh) {
  const d = paraDate(dh);
  return `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}/${d.getFullYear()} ${formatarHora(dh)}`;
}
function diaLongo(dh) {
  const d = paraDate(dh);
  return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}
function diaSemanaCurto(dh) { return DIAS_CURTOS[paraDate(dh).getDay()]; }
function mesCurto(dh) { return MESES[paraDate(dh).getMonth()].slice(0, 3); }
function diaMes(dh) { const d = paraDate(dh); return `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}`; }

/** Próximos 5 dias úteis a partir de amanhã (igual à tela original). */
function proximosDiasUteis() {
  const dias = [];
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  while (dias.length < 5) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) dias.push(new Date(d));
  }
  return dias;
}

function dinheiro(v) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// ------------------------------------------------------------ dados de teste
/**
 * Cria um cenário completo para simular o sistema: 5 médicos de planos
 * diferentes, 20 pacientes, consultas já realizadas (com avaliações),
 * consultas marcadas para hoje e para os próximos dias, dias lotados
 * (3 consultas) e pacientes na lista de espera.
 */
function sistemaDeTeste() {
  const s = new SistemaConsultaMedica();

  const medicos = [
    new Medico("Davi", "Cirurgia", ["Unimed", "Hapvida"]),
    new Medico("Ana Souza", "Dermatologia", ["Hapvida", "Amil"]),
    new Medico("Paulo Lima", "Clínico Geral", ["Unimed", "SulAmérica"]),
    new Medico("Carla Mendes", "Cardiologia", ["Amil", "Bradesco Saúde", "Unimed"]),
    new Medico("Rafael Costa", "Pediatria", []), // só particular
  ];
  medicos.forEach(m => s.adicionarMedico(m));

  const pacientes = [
    ["Maria", 30, SEM_PLANO], ["Fernanda", 22, "Hapvida"], ["João Silva", 45, "Unimed"],
    ["Lucas Oliveira", 8, SEM_PLANO], ["Beatriz Santos", 34, "Amil"], ["Pedro Alves", 61, "Unimed"],
    ["Juliana Rocha", 27, "Hapvida"], ["Gabriel Martins", 39, "SulAmérica"], ["Larissa Gomes", 52, "Bradesco Saúde"],
    ["Mateus Ferreira", 19, SEM_PLANO], ["Camila Ribeiro", 41, "Amil"], ["Thiago Barbosa", 33, "Unimed"],
    ["Isabela Carvalho", 6, SEM_PLANO], ["Rodrigo Teixeira", 58, "Bradesco Saúde"], ["Aline Pereira", 29, "Hapvida"],
    ["Felipe Araújo", 47, SEM_PLANO], ["Patrícia Moura", 36, "SulAmérica"], ["Gustavo Dias", 70, "Unimed"],
    ["Renata Cardoso", 25, "Amil"], ["Bruno Nogueira", 12, SEM_PLANO],
  ].map(([n, i, p]) => new Paciente(n, i, p));
  pacientes.forEach(p => s.adicionarPaciente(p));

  const atende = (m, p) => semPlano(p) || m.planosAceitos.includes(p.planoSaude);
  const pacientesDe = m => pacientes.filter(p => atende(m, p));

  // dias úteis antes de hoje (para consultas já realizadas)
  const diasPassados = [];
  const d = new Date(); d.setHours(0, 0, 0, 0);
  while (diasPassados.length < 6) {
    d.setDate(d.getDate() - 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) diasPassados.push(new Date(d));
  }
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const futuros = proximosDiasUteis();

  const descricoes = [
    "Consulta de rotina. Paciente sem queixas, exames em dia.",
    "Queixa de dor de cabeça frequente. Solicitado hemograma e retorno em 30 dias.",
    "Avaliação pós-tratamento, boa evolução.",
    "Pressão levemente alta. Orientado sobre alimentação e atividade física.",
    "Lesão na pele avaliada, receitado creme e acompanhamento.",
    "Check-up anual completo. Pedidos exames de sangue.",
  ];
  const comentarios = [
    "Muito atencioso, explicou tudo com calma.", "Atendimento rápido e eficiente.",
    "Gostei bastante, recomendo!", "Esperei um pouco, mas a consulta foi boa.",
    "Excelente profissional.", null, "Poderia ter explicado melhor o tratamento.", null,
  ];
  const notas = [5, 5, 4, 4, 5, 3, 4, 5, 2, 5];

  let k = 0;
  const pegar = (lista, i) => lista[i % lista.length];

  medicos.forEach((m, mi) => {
    const lista = pacientesDe(m);

    // 1) consultas já realizadas (passado), a maioria avaliada
    diasPassados.forEach((dia, di) => {
      if ((di + mi) % 2 === 1) return;
      [HORAS[(mi + di) % 5], HORAS[(mi + di + 2) % 5]].forEach((hora, hi) => {
        const p = pegar(lista, mi * 3 + di + hi * 5);
        const c = new Consulta(m, p, montarDataHora(dia, hora));
        c.realizarConsulta(pegar(descricoes, k), valorParticular(m));
        if (k % 4 !== 3) c.avaliar(pegar(notas, k), pegar(comentarios, k));
        s.consultas.push(c);
        k++;
      });
    });

    // 2) consultas de hoje, para aparecerem na agenda do médico
    if (mi < 3) {
      [HORAS[(mi + 1) % 5], HORAS[(mi + 3) % 5]].forEach((hora, hi) => {
        s.consultas.push(new Consulta(m, pegar(lista, mi + hi * 7 + 2), montarDataHora(hoje, hora)));
      });
    }

    // 3) próximos dias: uma consulta por dia, e um dia lotado (3) com lista de espera
    const diaLotado = futuros[mi % futuros.length];
    futuros.forEach((dia, di) => {
      const qtd = dia === diaLotado ? LIMITE_POR_DIA : (di + mi) % 3 === 0 ? 1 : 0;
      for (let i = 0; i < qtd; i++) {
        s.consultas.push(new Consulta(m, pegar(lista, mi * 2 + di + i * 4 + 1), montarDataHora(dia, HORAS[(i * 2 + mi) % 5])));
      }
    });
    // dois pacientes esperando uma vaga no dia lotado
    for (let i = 0; i < 2; i++) {
      s.listaEspera.push(new Consulta(m, pegar(lista, mi + i * 3 + 5), montarDataHora(diaLotado, HORAS[(i * 2 + mi + 1) % 5])));
    }
  });

  // garante que a paciente "Maria" tenha algo em cada parte da tela dela
  const maria = pacientes[0];
  const rafael = medicos[4];
  const proxMaria = montarDataHora(futuros[futuros.length - 1], 17);
  if (!s.consultas.some(c => c.medico === rafael && c.dataHora === proxMaria)) {
    s.consultas.push(new Consulta(rafael, maria, proxMaria));
  }
  const passada = new Consulta(medicos[2], maria, montarDataHora(diasPassados[diasPassados.length - 1], 11));
  passada.realizarConsulta("Consulta de rotina, tudo certo.", valorParticular(medicos[2]));
  s.consultas.push(passada); // sem nota: aparece "Avaliar atendimento"

  // evita dois pacientes no mesmo horário do mesmo médico
  const vistos = new Set();
  s.consultas = s.consultas.filter(c => {
    const chave = c.medico.nome + c.dataHora;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
  return s;
}
