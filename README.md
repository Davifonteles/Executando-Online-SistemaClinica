# Sistema Clínica (versão online)

Sistema de consultas médicas que roda direto no navegador, publicado pelo GitHub Pages.

É a versão web do projeto em Java (Swing) que está na pasta [`SistemaClínica/`](SistemaClínica/). A lógica é a mesma, separada em Model, Controller e View:

| Java (desktop) | Web (navegador) |
| --- | --- |
| `Model/` (Medico, Paciente, Consulta, SistemaConsultaMedica, ArquivoUtils) | `js/modelo.js` |
| `Controller/SistemaController.java` | `js/controlador.js` |
| `View/` (PainelLogin, AreaPaciente, AreaMedico, Tema...) | `js/telas.js` e `css/estilo.css` |
| `Main.java` (dados de exemplo) | `index.html` |

## Funcionalidades

- Entrar como paciente ou como médico, e cadastrar novos pacientes e médicos.
- **Paciente:** buscar médicos por nome ou especialidade, ver quem aceita o seu plano, agendar e cancelar consultas e avaliar o atendimento (1 a 5 estrelas e comentário).
- **Lista de espera:** cada médico atende até 3 consultas por dia. Depois disso o paciente entra na lista de espera e, se alguém cancelar naquele dia, a vaga passa para ele automaticamente.
- **Médico:** ver a agenda, realizar consultas (com descrição e valor cobrado de quem é particular), ver os atendimentos, exportar as consultas realizadas em CSV e ver as avaliações recebidas.
- Valores para pacientes particulares: Cardiologia R$ 300, Dermatologia R$ 200, Clínico Geral R$ 150, outras especialidades R$ 250. Quem tem plano não paga.

Os dados ficam salvos no próprio navegador (localStorage). O botão "Restaurar dados de exemplo", na tela de entrada, apaga tudo e volta aos dados iniciais.

## Como rodar

**Online:** em *Settings → Pages*, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`. O site fica em `https://davifonteles.github.io/Executando-Online-SistemaClinica/`.

**No computador:** basta abrir o arquivo `index.html` no navegador.

**Versão Java original:**

```bash
javac -encoding UTF-8 -d out $(find SistemaClínica -name "*.java")
java -cp out SistemaClínica.Main
```
