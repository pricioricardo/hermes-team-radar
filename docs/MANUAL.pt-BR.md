🌐 [English](MANUAL.md) · [Português (BR)](MANUAL.pt-BR.md) · [← Voltar ao README](../README.pt-BR.md)

# Manual do Hermes Team Radar

Referência da versão **0.5.0**. Para uma visão rápida, comece pelo [README](../README.pt-BR.md).

## Conteúdo

- [O que o Hermes Team Radar faz](#o-que-o-hermes-team-radar-faz)
- [Recursos](#recursos)
- [Instalação](#instalação)
- [Visualizações e interfaces](#visualizações-e-interfaces)
- [Modo demo](#modo-demo)
- [Status de saúde](#status-de-saúde)
- [Limites, sinais e alertas](#limites-sinais-e-alertas)
- [Histórico de atividade e uso](#histórico-de-atividade-e-uso)
- [Idiomas e localização](#idiomas-e-localização)
- [Arquitetura e fluxo de dados](#arquitetura-e-fluxo-de-dados)
- [Detalhes de resolução do quadro e integração com o host](#detalhes-de-resolução-do-quadro-e-integração-com-o-host)
- [Privacidade, segurança e acesso somente leitura](#privacidade-segurança-e-acesso-somente-leitura)
- [Limitações e compatibilidade](#limitações-e-compatibilidade)
- [Desenvolvimento e validação](#desenvolvimento-e-validação)

## O que o Hermes Team Radar faz

Quando agentes trabalham em um quadro Kanban do Hermes, sinais úteis de execução ficam espalhados entre configurações de perfis, bancos de sessão, logs dos workers e linhas de tarefas. O Hermes Team Radar reúne esses sinais em uma única visualização somente leitura:

- Cada perfil está executando o modelo para o qual foi configurado, ou fez **fallback** silencioso para outro modelo ou provedor?
- Um worker ainda está progredindo, ou seu processo morreu / o heartbeat está obsoleto?
- Quantos tokens e dólares estimados cada sessão em execução está consumindo, e quão cheio está seu contexto?
- Quais subagentes estão ativos ou concluídos, qual modelo estão usando e quantas ferramentas chamaram?
- Quais tarefas estão bloqueadas, por quê, e qual é o ID exato da tarefa a inspecionar?
- Como a atividade e o uso de tokens da equipe mudaram nos últimos 1, 7, 14 ou 30 dias?

O mesmo coletor alimenta o **plugin Desktop** (painel lateral acoplado, página completa, cartão da barra de status, botão na barra de título), a **aba Dashboard**, **`/radar`** no chat e **`hermes radar`** em um terminal. Tudo executa localmente e lê os dados sem modificá-los.

## Recursos

| Recurso | O que oferece |
| :--- | :--- |
| **Coletor somente leitura** | Lê `kanban.db`, `state.db` do perfil, `config.yaml` do perfil e uma cauda limitada dos logs dos workers. Nunca grava nos bancos de dados nem nos arquivos de configuração do Hermes. |
| **Modelo real vs. configurado** | Compara o modelo configurado do perfil (ou a sobrescrita da tarefa) com o modelo real da sessão ativa. Distingue `primary` (principal), `override` (sobrescrita), `fallback` (fallback) e `unknown` (desconhecido); mostra mudanças de provedor separadamente. |
| **Cartões de workers em execução** | Perfil, ID e título da tarefa, tempo decorrido, idade do heartbeat, liveness do PID, atividade atual, branch git quando presente, modelo/provedor, ferramentas da tarefa e telemetria de tokens/custo. |
| **Telemetria de tokens e contexto** | Total da sessão (`tot`), contexto atual (`ctx`), entrada/saída, leitura/escrita de cache, raciocínio (`think`), chamadas de API, chamadas de ferramentas, mensagens e custo estimado. |
| **Raio-X de subagentes** | Sessões filhas vinculadas por `parent_session_id`, com provedor/modelo, estado ativo/concluído, contagem de ferramentas e tooltip da última atividade. |
| **Sinais de travamento, consumo e possível loop** | Sinaliza heartbeats obsoletos ou PIDs mortos (`stalled`), alto uso de tokens/contexto (`high_burn`) e possíveis loops heurísticos (`repeat`, `error`, `burn`, `restarts`). |
| **Detalhes de tarefas bloqueadas** | Cartões bloqueados mostram o tipo e o título do bloqueio; expanda para ler o motivo registrado (com fallback para o último erro de falha da tarefa) e copiar o ID da tarefa. |
| **Quatro visualizações Desktop** | **Overview** (Visão geral), **Activity** (Atividade), **Usage** (Consumo) e **Alerts** (Alertas) na página completa; o painel acoplado e o popover da barra de status resumem o estado ao vivo. |
| **Cartão da barra de status** | Um rótulo compacto de saúde e um popover que lista agentes em execução, tarefas bloqueadas, totais ao vivo de tokens/custo e atalhos para o painel e a página completa. |
| **Botão na barra de título** | Um botão `◫ Radar` na barra de título mostra ou oculta apenas o painel do Radar. |
| **Alertas e preferências** | Notificações do SO baseadas em transições e, opcionalmente, falas do pet. Ajuste os limites de travamento, total de tokens e tokens de contexto, silencie perfis ou desative tipos de alerta individualmente. Armazenado por dispositivo. |
| **Histórico de atividade e uso** | Visualizações rolantes de 1, 7, 14 ou 30 dias, filtro por agente, barras de uso diário em UTC, detalhamentos por modelo/agente, marcador de histórico parcial e exportação CSV. |
| **Todos os quadros ativos** | Opção do painel fixo que agrupa os agentes em execução de todos os quadros e avisa quando algum quadro não pôde ser lido. |
| **Atualização adaptativa** | Consulta a cada 5 segundos com agentes em execução e com menos frequência em um quadro parado ou com a janela oculta. |
| **Demo local** | Um snapshot sintético renderizado apenas na página, sem gravações no quadro, uso de API ou notificações. A demo está sempre disponível, inclusive com workers reais ativos. |
| **Interface bilíngue** | Inglês por padrão; português (pt-BR) selecionável nas interfaces Desktop e Dashboard e na saída da CLI e do comando de barra. |
| **CLI, comando de barra, aba Dashboard, plugin Desktop** | `hermes radar`, `/radar`, a aba `/team-radar` do Dashboard e o plugin Desktop usam todos o mesmo coletor. |
| **Plugin autônomo** | `manifest_version: 2`, sem sobrescritas do núcleo, declara `requires_hermes: ">=0.23.0"` e o comando `radar`. |

## Instalação

### Requisitos

- Hermes Agent **>= 0.23.0** (declarado em `plugin.yaml`).
- Python 3 e acesso SQLite ao diretório inicial do Hermes para o coletor e a API do plugin.
- Node.js apenas para executar os testes JavaScript e as verificações de sintaxe.
- Para os recursos da interface Desktop, Hermes Desktop ou Hermes Webapp com o SDK do plugin. O gateway e o plugin Desktop devem estar na mesma versão.

### Instalar pelo catálogo do Hermes

```bash
hermes plugins install hermes-team-radar --enable
```

Você também pode abrir a [página no Marketplace](https://hermesagent.com/marketplace/hermes-team-radar) e escolher instalar. O catálogo instala exatamente o commit que foi revisado, então pode ficar uma versão atrás deste repositório até a próxima revisão ser aprovada. Rode `hermes plugins info hermes-team-radar` para ver qual versão ele oferece.

Se o painel ou a página não aparecer no Hermes Desktop, ative o **Team Radar** em **Capabilities → Plugins**.

### Instalar a partir de um clone local

Use esta opção para ter uma versão antes de ela chegar ao catálogo. Clone o repositório na tag `v0.5.0` e use o instalador dele. Não use um instalador do tipo pipe-para-shell.

```bash
git clone https://github.com/pricioricardo/hermes-team-radar.git
cd hermes-team-radar
git checkout v0.5.0
./install.sh
hermes plugins enable hermes-team-radar
```

`install.sh` resolve `HERMES_HOME` (padrão `~/.hermes`), cria os diretórios do plugin e cria links simbólicos do repositório em:

- `$HERMES_HOME/plugins/hermes-team-radar` — plugin e coletor
- `$HERMES_HOME/dashboard-plugins/hermes-team-radar` — aba Dashboard e API
- `$HERMES_HOME/desktop-plugins/hermes-team-radar` — plugin Desktop

Ele não baixa nada e não envia conteúdo remoto para um shell. No Windows sem um ambiente Bash/com links simbólicos, crie o mesmo layout copiando o repositório, `dashboard/` e `desktop/` para esses diretórios, ou execute o script pelo Git Bash/WSL se links simbólicos forem permitidos.

Em seguida, reinicie `hermes dashboard` se ele já estiver rodando e recarregue o plugin Desktop (paleta de comandos → **Reload desktop plugins**). Verifique a CLI primeiro:

```bash
hermes radar --boards
hermes radar --board default
```

O comando `/radar` do plugin também deve estar disponível no chat após habilitar o plugin.

### Hermes Desktop conectado a um gateway remoto

Os plugins de interface Desktop são carregados da máquina onde o app Desktop roda, enquanto o coletor e a API executam no host do gateway.

1. Instale e habilite o plugin no host do gateway como acima e confirme que `/api/plugins/hermes-team-radar/live` é servido pelo processo do dashboard do gateway.
2. Na **máquina Desktop local**, copie `desktop/plugin.js` deste repositório para o diretório local de plugins do desktop:
   - macOS / Linux: `~/.hermes/desktop-plugins/hermes-team-radar/plugin.js`
   - App empacotado no Windows: `%LOCALAPPDATA%\hermes\desktop-plugins\hermes-team-radar\plugin.js`
   - Instalações personalizadas: use o diretório de plugins do desktop mostrado nas configurações do Hermes Desktop.
3. Recarregue os plugins do desktop pela paleta de comandos.

Não espere que a interface Desktop seja carregada a partir do VPS remoto. Atualize os dois lados juntos: **Todos os quadros ativos** precisa do plugin 0.5.0 no gateway, e Atividade e Consumo precisam da 0.4.0 ou mais recente.

## Visualizações e interfaces

### Plugin Desktop

O plugin Desktop registra:

- **Página completa** em `/team-radar`, com as abas **Overview** (Visão geral), **Activity** (Atividade), **Usage** (Consumo) e **Alerts** (Alertas) — Alerts fica oculta enquanto a demo está ativa.
- **Painel lateral acoplado** na barra lateral direita, com uma lista compacta de tarefas em execução, a seção expansível de tarefas bloqueadas, linhas da equipe, alertas de fallback e uma seção discreta de **Technical details** (Detalhes técnicos) em cada cartão em execução.
- **Botão na barra de título** (`◫ Radar`) na área direita da barra de título, além de um ponto de status.
- **Entrada na navegação lateral** e a rota de página **`Team Radar`**.
- **Chip na barra de status** que abre um cartão com saúde, contagens, agentes em execução, tarefas bloqueadas, totais estimados ao vivo, atualização manual e atalhos de navegação.
- **Entradas na paleta de comandos**: alternar o painel lateral, abrir a página completa e alternar os modos de encaixe (dock).

Todas as visualizações usam o mesmo snapshot, obtido da API local do gateway por meio de `ctx.rest`. A página acrescenta requisições de histórico quando Atividade ou Consumo precisa delas.

#### Ritmo de atualização

O plugin Desktop consulta com mais frequência enquanto há algo rodando e reduz o ritmo quando não há nada para acompanhar.

| Situação | Janela visível | Janela oculta |
| :--- | :--- | :--- |
| Agentes em execução | 5 segundos | 15 segundos |
| Nenhum agente em execução | 15 segundos | 30 segundos |
| Sem conexão | 5 segundos | 30 segundos |

- Voltar para a janela atualiza na hora. O mesmo vale para **Atualizar**, trocar de quadro e abrir a página completa.
- Uma tarefa nova pode levar até 15 segundos para aparecer em um quadro parado, ou 30 segundos com a janela oculta. Os alertas seguem o mesmo atraso.
- Com **Todos os quadros ativos** ligado, um agente em qualquer quadro conta como em execução. Enquanto algum quadro não puder ser lido, a janela visível mantém o ritmo de 5 segundos.
- Uma consulta lenta pula a próxima verificação em vez de colocar outra na fila.
- “Oculta” é o que o host informa: em geral, janela minimizada ou aba do navegador em segundo plano. Uma janela coberta por outra ainda pode contar como visível, e o navegador pode desacelerar ainda mais as abas em segundo plano.

#### Modos de encaixe (dock)

| Modo | Comportamento |
| :--- | :--- |
| **Auto** | Mostra o painel enquanto o quadro tem um fluxo ativo ou uma contagem de tarefas em execução/bloqueadas, e o oculta quando não há esse tipo de trabalho. |
| **Fixo** (`always`; em inglês, **Pinned**) | Mantém o painel visível continuamente. |
| **Oculto** (em inglês, **Hidden**) | Mantém o painel fechado; o botão da barra de título, o chip da barra de status e a página completa continuam disponíveis. |

O modo fica persistido por dispositivo no armazenamento do plugin. **Um dispositivo sem modo de encaixe salvo começa em `Oculto`**; selecione `Auto` ou `Fixo` no painel, na página ou na paleta de comandos para alterá-lo. O botão da barra de título alterna apenas o painel. O cabeçalho do painel tem controles de atualizar, abrir página completa e fechar.

#### Todos os quadros ativos

![Painel fixo com os agentes em execução agrupados por quadro](images/pt/boards.png)

No modo **Fixo**, marque **Todos os quadros ativos** para agrupar os agentes em execução por quadro no painel direito. A escolha é mantida ao trocar de conversa ou recarregar o aplicativo. Novos quadros com agentes em execução aparecem na próxima atualização. Tarefas concluídas e quadros inativos ficam de fora. Se os dados estiverem incompletos, o painel exibe um aviso em vez de indicar que não há atividade. Desmarque a opção para voltar ao quadro selecionado.

A visualização usa a mesma consulta ao vivo (`GET /live?active_boards=true`) e requer a versão correspondente do plugin no servidor. Os modos Auto e Oculto não consultam outros quadros. A página, o histórico, a barra de status e os alertas continuam vinculados ao quadro selecionado.

#### Popover da barra de status e detalhes

- O chip de status reflete a conectividade e a saúde. Em uma indisponibilidade, ele mostra **Offline** (sem conexão) e não exibe leituras obsoletas.
- O popover mostra agentes em execução, IDs de tarefas bloqueadas, totais de tokens ao vivo dos fluxos ativos e um custo estimado rotulado como `est.`. Se apenas alguns fluxos têm valores de custo finitos, o total é marcado como `(partial)` (parcial).
- Perfis ociosos ficam recolhidos por padrão no painel e nas seções da equipe; use o botão **Idle** (Ocioso) para exibi-los.
- Os cartões em execução mostram um resumo compacto. Abra **Technical details** (Detalhes técnicos) para ver detalhamentos de tokens, chamadas de ferramentas, chamadas de API, custo, nomes de ferramentas recentes e até quatro subagentes.

### Aba Dashboard

![Aba Dashboard com fluxo ao vivo, membros da equipe e alertas de troca de modelo](images/pt/dashboard.png)

O plugin do Dashboard (`dashboard/`) acrescenta uma aba **Team Radar** em `/team-radar` depois do Kanban, além de rotas de API sob `/api/plugins/hermes-team-radar/`:

- `GET /boards` — slugs de quadros descobertos.
- `GET /live?board=<slug>` — snapshot ao vivo do coletor. Acrescente `active_boards=true` para incluir os agentes em execução de todos os quadros.
- `GET /history?board=<slug>&days=<1..30>` — eventos e uso rolantes.

A página do Dashboard oferece chips de KPI, cartões de fluxo ao vivo, cartões da equipe, alertas de fallback, um seletor de quadro, um botão EN/PT, atualização manual e atualização automática: a cada 5 segundos com agentes em execução e a cada 15 segundos nos demais casos. Ela pausa enquanto a aba do navegador está oculta e atualiza quando você volta. Ela usa `SDK.fetchJSON` com fallback para `SDK.authedFetch` em vez de `fetch` direto. A experiência com várias abas de Activity, Usage e Alerts fica no plugin Desktop. Requisições de histórico do Dashboard fora da faixa de 1 a 30 dias são rejeitadas com HTTP 422.

### Comando de barra e CLI

O plugin registra o comando `radar` para o chat e a CLI.

```bash
# Chat slash commands
/radar                    # Active board summary
/radar my-board           # Specific board
/radar my-board json      # Machine-readable JSON snapshot
/radar boards             # List available boards
/radar lang=pt            # Portuguese text output
/radar help               # Usage help

# CLI equivalents
hermes radar
hermes radar --board my-board
hermes radar --board my-board --json
hermes radar --boards
hermes radar --locale pt
```

- Opções da CLI: `--board <slug>`, `--json`, `--boards` e `--locale` / `--lang` (`en` ou `pt`). `--boards` imprime um array JSON dos quadros descobertos.
- A saída em texto lista o quadro, contagens de tarefas, fluxos em execução com tarefa/modelo/ferramentas/subagentes, linhas da equipe e até seis alertas de fallback das últimas 24 horas.
- `--json` imprime o snapshot do coletor. A CLI sai com código `0` quando o snapshot é válido e `1` quando o quadro não pode ser resolvido ou aberto.
- `/radar boards` marca o quadro atual com `*`; as entradas de quadro em JSON incluem `slug`, `db_path` e `is_current`.

## Modo demo

O botão **Start demo** (Iniciar demo) renderiza um snapshot sintético autocontido para os perfis fictícios **Nova** e **Orion**, com tarefas, tokens, custos, um fallback ativo e histórico sintéticos.

- O estado da demo é local à página completa. Ele **não** chama o gateway, não grava em nenhum quadro, não consome tokens de API, não emite notificações nem altera o estado de alertas. A consulta ao quadro ativo continua em segundo plano.
- Os cartões da demo são rotulados com o quadro `DEMO` e um aviso: **Demo · simulated data on this page only** (Demo · dados simulados apenas nesta página).
- A aba **Alerts** (Alertas) fica oculta enquanto a demo está ativa. Use **Exit demo** (Sair da demo) para voltar à visão geral ao vivo.
- **Start demo** está disponível mesmo enquanto há workers ativos. A simulação nunca substitui o monitoramento ao vivo no dock, na barra de título ou na barra de status.
- O modo demo gera seus dados em memória para a página; nada é gravado em disco.

## Status de saúde

A saúde no Desktop é calculada a partir do snapshot e de qualquer erro de conexão, nesta ordem. O primeiro estado que corresponde prevalece.

| Status | Quando se aplica | Significado |
| :--- | :--- | :--- |
| **Offline** (sem conexão) | Erro de requisição, ou o snapshot tem `ok: false` | O gateway não pôde ser alcançado, o quadro selecionado está indisponível ou o plugin de backend não está ativo. Leituras antigas são limpas e uma ação de **Retry** (Tentar novamente) é oferecida. |
| **Loading** (carregando) | Ainda não há snapshot e não há erro | Carregamento inicial. |
| **Critical** (crítico) | Algum fluxo tem `pid_alive === false`, ou algum `loop_reason` é `restarts` | Um processo de worker morreu ou a tarefa atual falhou repetidamente ao gerar (spawn). |
| **Degraded** (degradado) | Alguma contagem de tarefas bloqueadas é diferente de zero, ou algum fluxo está `stalled`, ou algum fluxo tem um `loop_reason` | Trabalho bloqueado, heartbeat obsoleto ou uma heurística de possível loop (`repeat`, `error` ou `burn`). |
| **Attention** (atenção) | Algum fluxo está `high_burn` ou tem `model_status === "fallback"`, ou há algum alerta de fallback ativo | Uso elevado de tokens/contexto ou fallback de modelo ativo. |
| **Healthy** (saudável) | Existem fluxos ativos, ou o quadro tem contagens de execução/bloqueio | Há trabalho ativo e nenhuma condição de prioridade maior se aplica. |
| **Idle** (ocioso) | Caso contrário | O quadro não tem trabalho ativo nem condições de aviso. |

> Tarefas bloqueadas já são classificadas como **Degraded** (degradado), então um quadro que está executando e bloqueado mostra **Degraded**, não **Healthy**.

Status do modelo em cada fluxo em execução:

| `model_status` | Significado |
| :--- | :--- |
| `primary` (principal) | O modelo real da sessão é igual ao modelo configurado do perfil e não há sobrescrita de tarefa. |
| `override` (sobrescrita) | O modelo real da sessão é igual ao `model_override` da tarefa. |
| `fallback` (fallback) | O modelo real da sessão difere da sobrescrita da tarefa ou do modelo configurado. |
| `unknown` (desconhecido) | O modelo real ou o modelo esperado está ausente nos dados disponíveis. |

O estado de membro nas linhas da equipe é `working` (em execução, com tarefas rodando), `blocked` (bloqueado, sem tarefas em execução mas com tarefas bloqueadas), `ready` (pronto, com tarefas prontas) ou `idle` (ocioso). Os cartões em execução continuam sendo a fonte da verdade por tarefa; a linha da equipe resume o perfil.

Os selos dos cartões em execução são `PRIMARY` (principal), `OVERRIDE` (sobrescrita), `FALLBACK` (fallback), `STALLED` (travado) e `HIGH BURN` (alto consumo). Tarefas bloqueadas aparecem em sua própria seção com `#task_id`, tipo de bloqueio opcional, título, motivo expansível e **Copy ID** (Copiar ID).

## Limites, sinais e alertas

### Limites padrão

| Sinal | Padrão | Onde se aplica |
| :--- | :--- | :--- |
| Timeout do heartbeat de travamento | `180` segundos | O coletor marca `stalled` quando `heartbeat_age_seconds >= 180`; o Desktop reavalia usando a preferência do dispositivo. Um PID morto marca travamento independentemente do heartbeat. |
| Limite de tokens totais | `2,000,000` | O coletor marca `high_burn` quando `total_tokens >= 2,000,000`; o Desktop reavalia usando a preferência do dispositivo. |
| Limite de tokens de contexto | `160,000` | O coletor marca `high_burn` quando `context_tokens >= 160,000`; o Desktop reavalia usando a preferência do dispositivo. |

Na aba **Alerts** (Alertas) do Desktop, os limites podem ser alterados (inteiros positivos) e salvos por dispositivo. A interface os aplica aos cartões de fluxo do quadro e dos membros e os usa para notificações de transição. Eles **não são enviados ao servidor** e não alteram a saída da CLI, do Dashboard ou do JSON do coletor. Mudanças de limite são tratadas como uma nova linha de base, não como um novo evento de alerta.

Totais de tokens incluem entrada, saída, leitura de cache e escrita de cache. Tokens de raciocínio são reportados separadamente como `think`. O contexto atual vem de `model_config._usage_anchor.prompt_tokens` da sessão, quando presente. O custo usa `actual_cost_usd` quando disponível, senão `estimated_cost_usd`; é uma estimativa, não uma fatura.

### Heurísticas de possível loop

Possíveis loops são **heurísticas, não provas**. Elas nunca fazem o plugin parar ou repetir um worker.

| `loop_reason` | Evidência |
| :--- | :--- |
| `repeat` (repetição) | Nos últimos 15 minutos, os registros mais recentes de chamadas de ferramentas do assistente repetem a mesma chamada única três vezes seguidas (mesmo nome e argumentos normalizados). |
| `error` (erro) | Nos últimos 15 minutos, os resultados de ferramentas mais recentes são três falhas consecutivas da mesma ferramenta. Falhas são detectadas por texto de erro/exceção/traceback ou campos JSON como `error`, `success: false`, `ok: false` ou `exit_code` diferente de zero. |
| `burn` (consumo) | Uma sessão kanban vinculada e em execução rodou pelo menos 60 segundos com pelo menos 500.000 tokens de entrada e pelo menos 8 chamadas de API, mas no máximo 256 tokens de saída, zero chamadas de ferramentas registradas e nenhuma ferramenta recente. |
| `restarts` (reinícios) | Pelo menos três tentativas anteriores da tarefa atual, para o mesmo perfil, terminaram com `spawn_failed` nos últimos 30 minutos. |

A detecção de loop usa a sessão ativa vinculada. Uma sessão é vinculada por um marcador de evento `owner_admitted` para a tarefa/execução atual, depois pela última linha `Session:` ou `session_id:` no log do worker e, por fim, pela sessão recente mais próxima com `source = 'kanban'`. A evidência de loop nunca inclui argumentos de ferramentas nem conteúdo de saída de ferramentas.

### Alertas de troca de modelo (fallback)

- Alertas de fallback ativos são criados quando o modelo real de um fluxo em execução difere da sobrescrita da tarefa ou do modelo configurado do perfil. Eles incluem `expected_model`, `actual_model`, ID da tarefa e horário de início da sessão, e são marcados como `live`.
- Alertas de fallback históricos examinam até 10 sessões recentes com `source = 'kanban'` iniciadas nas últimas 24 horas cujo modelo difere do modelo configurado do perfil.
- O coletor ativo retorna no máximo 15 alertas de fallback; a saída em texto da CLI mostra até 6 e a seção compacta do dock mostra até 4.
- Diferenças de provedor aparecem nos cartões como `configured provider → actual provider` (provedor configurado → provedor real). O status do modelo é baseado no nome do modelo; uma troca de provedor isolada não cria um status de modelo `fallback`.
- A detecção de fallback compara nomes de modelo configurados e reais a partir de dados armazenados. Ela não inspeciona respostas HTTP, erros de cota ou detalhes de roteamento, então um modelo escolhido intencionalmente pode aparecer como fallback se a configuração do perfil ou a sobrescrita da tarefa não foi atualizada.

### Tipos de alerta e entrega

Alertas disparam em **transições de estado** entre consultas bem-sucedidas ao mesmo quadro. O primeiro snapshot após carregamento, registro ou troca de quadro estabelece uma linha de base e não emite alertas de transição.

| Tipo de alerta | Gatilho |
| :--- | :--- |
| `stalled` (travado) | Um fluxo fica travado sob os limites atuais. |
| `fallback` (fallback) | Uma nova chave de alerta de fallback aparece (perfil, modelo real e identidade de horário/sessão/tarefa). |
| `blocked` (bloqueado) | Um perfil ganha um ID de tarefa recém-bloqueada ou sua contagem de bloqueios aumenta. |
| `done` (concluído) | A contagem de tarefas concluídas do quadro aumenta; o corpo informa quantas foram concluídas no quadro inteiro. |
| `allDone` (tudo concluído) | O snapshot anterior tinha tarefas abertas e o `total_open` atual é zero, junto com um aumento nas conclusões. |
| `subagent` (subagente) | Aparece um subagente com ID de sessão que não estava presente no snapshot anterior. |
| `highBurn` (alto consumo) | Um fluxo cruza o limite de tokens totais ou de tokens de contexto. |
| `possibleLoop` (possível loop) | Um fluxo ganha um `loop_reason` não vazio ou seu motivo muda. |

A entrega usa `ctx.os.notify` quando disponível e, para a maioria dos tipos de alerta, `ctx.pet.say` com um tom `info`/`wait`/`error`. Ambas as chamadas são detectadas por recurso e tolerantes a falhas. As preferências de alerta são armazenadas por dispositivo sob a chave `alertPreferences` do armazenamento do plugin; a aba de configurações pode desativar qualquer tipo de alerta, ajustar limites ou silenciar perfis específicos. Silenciar um perfil suprime os alertas **desse perfil**, mas **não silencia os alertas `done` e `allDone` de todo o quadro**. As preferências de alerta são locais ao dispositivo/navegador e não são compartilhadas com o gateway nem com outros dispositivos.

O plugin é apenas de observabilidade: **ele nunca para, repete, reenfileira, edita ou desbloqueia workers**.

## Histórico de atividade e uso

As abas **Activity** (Atividade) e **Usage** (Consumo) solicitam histórico ao gateway quando abertas e quando o período, o quadro ou o controle de atualização muda. O modo demo usa seu histórico sintético em memória.

- **Períodos:** últimas 24 horas, 7, 14 ou 30 dias. A visualização padrão no Desktop é de 7 dias. A API aceita `days` de 1 a 30.
- **Escopo do quadro:** as requisições são limitadas ao quadro selecionado; uma incompatibilidade de quadro é tratada como erro, sem recorrer a outro quadro.
- **Activity** é uma linha do tempo apenas de metadados: horário, perfil do agente, ID da tarefa e tipo de evento como `created` (criado), `claimed` (assumido), `completed` (concluído), `blocked` (bloqueado) ou `owner_admitted` (sessão vinculada, exibida como *session linked* quando conhecida; senão o tipo bruto). Os payloads dos eventos não são retornados. As primeiras 20 entradas aparecem diretamente; as mais antigas ficam atrás da seção expansível **Older activity** (Atividade mais antiga).
- **Usage** resume tokens, custo estimado, sessões, chamadas de API, tokens em cache e duração registrada; mostra barras diárias de tokens agrupadas pela **data UTC de início da sessão**, uma comparação por modelo e uma comparação por agente. Sessões sem estimativa de custo finita são contadas separadamente e o total de custo inclui apenas as estimativas disponíveis.
- **Filtro de agente** restringe a linha do tempo e as tabelas de uso a um perfil; **Export CSV** (Exportar CSV) baixa a seleção filtrada atual no navegador. As células CSV são colocadas entre aspas, limpas de caracteres de controle, prefixadas com BOM e neutralizadas contra prefixos de fórmula de planilha.

### Limites e histórico parcial

O histórico é intencionalmente limitado para não carregar nem bloquear um quadro ativo:

- No máximo **500 eventos** e **200 execuções** são lidos por requisição; linhas de marcador para `owner_admitted` também são limitadas a 200.
- Usage examina até **32 perfis** e até **400 sessões candidatas por perfil**, com um orçamento de tempo de 1 segundo por requisição. Mais de 500 linhas de uso são truncadas.
- A vinculação sessão-tarefa tenta primeiro os marcadores `owner_admitted`, depois IDs de sessão encontrados nos últimos 64 KiB do `<task_id>.log` do worker e, por fim, correspondência por intervalo de execução para logs legados. Um log legado pode conter várias tentativas, então sessões só são aceitas quando mapeiam para uma única tarefa.
- Tabelas/colunas ausentes, formatos de esquema desconhecidos, registros ilegíveis, bancos de perfil ausentes ou truncamento definem `partial: true`. A interface mostra **Partial history: some records may be missing** (histórico parcial: alguns registros podem estar ausentes).
- O coletor retorna metadados de eventos e uso numérico limitado, não corpos de mensagens, prompts ou argumentos de ferramentas.
- O custo é uma estimativa baseada nos campos armazenados; os totais são atribuídos à data UTC em que a sessão começou e **não são divididos entre dias**, então a primeira e a última barra podem ser dias parciais.
- Um quadro sem esquema de histórico ainda retorna uma resposta parcial bem-sucedida, em vez de inventar dados.

## Idiomas e localização

- **O inglês é o padrão** para CLI, comandos de barra, Dashboard e Desktop.
- **O português (`pt` / pt-BR) é uma opção**, nunca o padrão implícito:
  - O Desktop segue o idioma do host por meio de `ctx.i18n`, ou do botão `EN`/`PT` do plugin. A escolha fica armazenada por dispositivo e atualiza as strings registradas.
  - O Dashboard segue o idioma do host quando disponível, senão o inglês, e tem um botão `EN`/`PT` armazenado no local storage.
  - A saída da CLI/comando de barra aceita `--locale pt`, `--lang pt`, `/radar lang=pt` ou `/radar locale=pt`.
  - A ordem de resolução do idioma na CLI é: argumento explícito, `HERMES_TEAM_RADAR_LOCALE`, `HERMES_LOCALE` e, por fim, `en`. Valores que começam com `pt` selecionam português; qualquer outro valor seleciona inglês.
- As chaves e valores JSON do coletor (como `model_status`, status de tarefa e `loop_reason`) são identificadores estáveis em inglês, independentemente do idioma de exibição. Apenas o texto de apresentação é traduzido.

## Arquitetura e fluxo de dados

```mermaid
flowchart LR
    subgraph Local["Hermes home (read-only)"]
        K[(kanban.db<br/>?mode=ro)]
        S[(profiles/*/state.db<br/>?mode=ro)]
        C[(profiles/*/config.yaml<br/>parsed read-only)]
        L[worker logs<br/>last 64 KiB]
    end

    K --> COL[collector.py]
    S --> COL
    C --> COL
    L --> COL

    COL --> CLI["/radar &amp; hermes radar"]
    COL --> API["Dashboard API<br/>/live · /boards · /history"]

    API --> DASH[Dashboard tab<br/>/team-radar]
    API -->|ctx.rest| DESK[Desktop plugin<br/>full page · dock · title bar · status bar]
    DESK --> NOTIFY["ctx.os.notify<br/>ctx.pet.say"]
    DESK --> STORE[(plugin storage<br/>locale · dock mode · alert prefs)]
```

O coletor abre bancos SQLite com `?mode=ro` e um curto timeout de ocupação, define prazos para o manipulador de progresso a fim de limitar as consultas e fecha todas as conexões. Ele resolve o diretório inicial ativo do Hermes a cada chamada. A API do Dashboard é montada sob `/api/plugins/hermes-team-radar/`; o plugin Desktop conversa com essa API pelo SDK do host, não por acesso direto ao banco no cliente.

## Detalhes de resolução do quadro e integração com o host

Esses detalhes importam ao diagnosticar “quadro não encontrado” ou dados vazios:

- **Diretório inicial do Hermes:** resolvido a cada chamada por `hermes_constants.get_hermes_home()`, com fallback para `HERMES_HOME` ou `~/.hermes` fora do ambiente Hermes. Quando invocado por um perfil secundário sob `<root>/profiles/<name>` e esse perfil não tem um armazenamento Kanban local, o coletor sobe até o diretório inicial raiz do Hermes.
- **Quadro padrão:** `<root>/kanban.db`, com fallback legado `<root>/kanban/kanban.db`. Seus logs ficam em `<root>/kanban/logs`.
- **Quadros nomeados:** `<root>/kanban/boards/<slug>/kanban.db`, com logs no diretório `logs/` irmão.
- **Quadro atual:** lido de `<root>/kanban/current` (um arquivo de texto simples com o slug ou um link simbólico). Sem um argumento explícito de quadro, `HERMES_KANBAN_BOARD` tem precedência sobre o arquivo do quadro atual. Argumentos explícitos `--board` / `/radar <slug>` têm precedência.
- **Validação de slug:** nomes de quadro devem corresponder a `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$` e devem resolver para um quadro descoberto antes de qualquer caminho ser aberto. Slugs desconhecidos e strings de travessia são rejeitados; a caixa é preservada conforme descoberto.
- **Análise de config:** `config.yaml` é analisado com `hermes_yaml.safe_load` quando o Hermes o fornece, com fallback para PyYAML fora do ambiente. O coletor lê modelo padrão/modelo/provedor, `fallback_providers` e entradas `auxiliary`; ele não expõe segredos.
- **Sonda de PID no Windows:** no POSIX, a liveness usa `os.kill(pid, 0)`, que não envia sinal. No Windows, usa `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` e `GetExitCodeProcess` com `STILL_ACTIVE`; acesso negado é tratado como vivo e `os.kill` nunca é chamado. Se a sonda não estiver disponível, a liveness é `null` e, por si só, não marca um travamento.
- **Barra de título:** o botão registra-se em `TITLEBAR_AREAS.right`, evitando áreas da barra de título que não podem ser renderizadas.
- **Sem `fetch` bruto no navegador:** o Desktop usa `ctx.rest`; o Dashboard usa `SDK.fetchJSON` ou `SDK.authedFetch`. As interfaces não chamam uma URL arbitrária e não autenticada.

## Privacidade, segurança e acesso somente leitura

- **Bancos somente leitura:** toda conexão SQLite usa uma URI de arquivo com `?mode=ro` e `uri=True`. O coletor nunca cria, migra, atualiza ou exclui linhas em `kanban.db` ou `state.db`.
- **Leituras limitadas:** consultas de tarefas excluem tarefas arquivadas e limitam execuções e eventos recentes; varreduras de mensagens/ferramentas usam janela recente e limite de tamanho; logs de workers são lidos apenas dos últimos 64 KiB; o histórico tem limites de eventos, execuções, perfis e tempo. Prazos de consulta evitam que leituras longas bloqueiem um quadro.
- **O que é lido:** linhas de tarefas e contagens de status, execuções de tarefas, eventos de tarefas (motivos de bloqueio e marcadores de sessão *owner-admitted*), vínculos de tarefas, linhas de sessão de perfil e metadados recentes de ferramentas, linhas filhas de subagentes, configuração de modelo do perfil e linhas de sessão dos logs dos workers. Títulos de tarefas, nomes de perfis, nomes de ferramentas, motivos de bloqueio e métricas de tokens/custo aparecem na interface. Argumentos de ferramentas e conteúdo de resultados de ferramentas são usados apenas para calcular uma heurística de loop em memória e não são retornados.
- **Sem exfiltração de rede:** o coletor não faz requisições de rede externas, não executa comandos shell, não baixa código e não tem telemetria. As interfaces chamam apenas os endpoints locais do plugin do gateway Hermes pelo SDK do host (ou o gateway do dispositivo local).
- **Sem leitura de credenciais:** o plugin não lê `.env`, armazenamentos de token, chaves de API nem conteúdo de mensagens de assistente para exibição. Ele lê nomes de modelo/provedor da configuração e métricas das linhas de sessão.
- **Apenas estado local:** preferências de exibição (modo de encaixe, idioma, limites de alerta, tipos de alerta desativados, perfis silenciados) ficam no armazenamento do plugin do host / local storage do navegador no dispositivo. A exportação CSV é gerada localmente no navegador. Nada disso é enviado.
- **Sem modificações no host:** nenhuma sobrescrita ou monkey patch do núcleo; o plugin é autônomo, manifest-v2, com `provides_commands: [radar]` e `provides_tools: []`.
- **Sem ações:** não há botões nem APIs para modificar tarefas, repetir workers ou enviar prompts. Apenas observabilidade.

## Limitações e compatibilidade

- **Pareamento de versões:** mantenha o plugin do gateway e a interface Desktop na mesma versão. **Todos os quadros ativos** precisa do gateway 0.5.0 e avisa quando ele falta. Atividade e Consumo precisam da API `/history`, da 0.4.0 ou mais recente.
- **Atraso na atualização:** um quadro parado ou uma janela oculta é consultado com menos frequência, então tarefas novas e alertas podem chegar com até 30 segundos de atraso.
- **Padrão do dock:** sem preferência salva, o dock inicia em `Oculto`, não em `Auto`.
- **Sinais heurísticos:** os sinais de fallback, travamento, consumo e loop são derivados de linhas e configurações armazenadas; podem gerar falsos positivos ou negativos. Não são prova de falha e nunca disparam intervenção automática.
- **Vinculação de sessão:** a telemetria de tarefas depende de marcadores de propriedade da sessão, logs dos workers ou correspondência com a sessão mais próxima. Workers iniciados sem acesso ao estado do perfil ou com um valor diferente de *session source* podem mostrar dados desconhecidos de modelo/tokens em vez de um sinal de fallback.
- **Limites do histórico:** 500 eventos, 200 execuções, 32 perfis, 400 sessões candidatas por perfil, orçamento de 1 segundo e cauda de log de 64 KiB significam que quadros muito ocupados podem retornar dados parciais. Os totais usam a data de início da sessão em UTC, não divididos entre dias.
- **Custos:** estimados a partir de campos armazenados da sessão e podem estar ausentes em algumas sessões; os totais incluem apenas estimativas numéricas disponíveis.
- **Escopo de exibição:** o Desktop tem as quatro abas e as preferências; a aba Dashboard é a visualização mais simples de KPIs/fluxos. As notificações de alerta exigem suporte do host Desktop (`ctx.os.notify`, opcionalmente `ctx.pet.say`).
- **Escopo de idioma:** apenas inglês e português são suportados. Outros idiomas recorrem ao inglês.
- **Windows:** o caminho de PID no Windows é implementado com `OpenProcess`/`GetExitCodeProcess` via ctypes e coberto por um teste unitário que proíbe `os.kill` em `win32`; este ambiente não executou isso em um host Windows físico.

## Desenvolvimento e validação

Os testes usam bancos sintéticos e ambientes VM; não exigem um quadro ou perfil Hermes real.

```bash
# Python collector and history tests
python3 -m unittest discover -s tests -p 'test_*.py' -v

# Check Desktop plugin syntax
node --input-type=module --check < desktop/plugin.js

# JavaScript tests: health priority, demo isolation, polling guards, dock/status behavior, refresh pace, alerts, history UI
node --test tests/*.mjs

# Validate the Hermes plugin manifest and structure (when the Hermes CLI is available)
hermes plugins validate .
```

Estrutura do repositório:

| Caminho | Finalidade |
| :--- | :--- |
| `collector.py` | Coletor somente leitura de SQLite/config/logs, resolução de quadro, agregação de histórico, heurísticas de loop. |
| `commands.py` | Manipuladores da barra e da CLI, seleção de idioma, formatação de texto/JSON. |
| `dashboard/plugin_api.py` | Rotas FastAPI para `/boards`, `/live`, `/history`. |
| `dashboard/dist/` | Interface e estilos da aba Dashboard. |
| `desktop/plugin.js` | Plugin Desktop/Webapp: página, dock, barra de título, barra de status, popover, alertas, insights. |
| `plugin.yaml` | Manifesto Hermes (`manifest_version: 2`, versão, comando). |
| `install.sh` | Instalador local por link simbólico para os diretórios do plugin, Dashboard e Desktop. |
| `docs/` | Este manual e as imagens. |
| `tests/` | Testes Python do coletor/histórico e testes Node do comportamento da interface e dos alertas. |

Execute as suítes acima antes de depender de um resultado específico no seu checkout.
