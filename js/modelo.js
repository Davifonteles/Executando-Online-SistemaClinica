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
    console.warn("Não foi possível ler os dados salvos; usando exemplo.", e);
  }
  return sistemaDeExemplo();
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
