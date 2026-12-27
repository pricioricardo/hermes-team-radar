<div align="center">

🌐 [English](README.md) · **Português (BR)**

![Hermes Team Radar: a página completa ao lado do painel fixo com agentes de dois quadros](docs/images/pt/hero.png)

# 📡 Hermes Team Radar

**Veja o que sua equipe do Hermes Agent está fazendo agora, sem interferir no trabalho dela.**

[![Versão 0.5.0](https://img.shields.io/badge/vers%C3%A3o-0.5.0-10b981?style=flat-square)](CHANGELOG.md)
[![Hermes 0.23.0 ou mais recente](https://img.shields.io/badge/Hermes-%E2%89%A5%200.23.0-6366f1?style=flat-square)](plugin.yaml)
[![Somente leitura](https://img.shields.io/badge/dados-somente%20leitura-14b8a6?style=flat-square)](docs/MANUAL.pt-BR.md#privacidade-segurança-e-acesso-somente-leitura)
[![Inglês e português](https://img.shields.io/badge/idiomas-EN%20%C2%B7%20PT--BR-f59e0b?style=flat-square)](docs/MANUAL.pt-BR.md#idiomas-e-localização)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-64748b?style=flat-square)](LICENSE)

[Instalar](#instalar) · [Tour](#tour) · [Manual](docs/MANUAL.pt-BR.md) · [Mudanças](CHANGELOG.md) · [Marketplace](https://hermesagent.com/marketplace/hermes-team-radar)

</div>

---

## O que ele responde

| Pergunta | Onde você vê |
| :--- | :--- |
| Quem está trabalhando, em qual tarefa e há quanto tempo? | Cartões em execução, no painel e na página completa |
| Algum agente **trocou de modelo ou provedor em silêncio**? | Selo `TROCA DE MODELO` e alertas de troca |
| Algum agente travou, morreu ou está andando em círculos? | Avisos de `TRAVADO` e de possível loop |
| Quantos tokens isso está usando, e a que custo estimado? | Detalhes técnicos e aba **Consumo** |
| O que está bloqueado, e por quê? | Seção de bloqueadas, com o motivo e o ID da tarefa |
| O que aconteceu nos últimos 30 dias? | Abas **Atividade** e **Consumo**, com exportação CSV |

## Novidades da 0.5.0

<table>
<tr>
<td width="42%"><img src="docs/images/pt/boards.png" alt="Painel fixo com agentes em execução agrupados em dois quadros" /></td>
<td valign="top">

### Todos os quadros ativos

Deixe o painel no modo **Fixo** e marque **Todos os quadros ativos** para acompanhar os agentes em execução de todos os quadros, agrupados por quadro. Contribuição de [@copystring](https://github.com/copystring) no [#1](https://github.com/pricioricardo/hermes-team-radar/pull/1).

### Atualização adaptativa

O plugin Desktop consulta a cada **5 segundos** com agentes em execução, a cada **15** com o quadro parado e em até **30** com a janela oculta. Ao voltar, ele atualiza na hora.

[Veja o ritmo de atualização →](docs/MANUAL.pt-BR.md#ritmo-de-atualização)

</td>
</tr>
</table>

## Instalar

Você precisa do Hermes Agent **0.23.0 ou mais recente**.

```bash
hermes plugins install hermes-team-radar --enable
```

Depois, abra **Team Radar** na barra lateral do Hermes Desktop ou use `/radar` no chat. Nenhum agente rodando? Escolha **Iniciar demonstração** para explorar com dados simulados.

> [!NOTE]
> O catálogo instala um commit revisado, então uma versão nova pode levar alguns dias para chegar lá. Para ter antes, [instale a partir de um clone](docs/MANUAL.pt-BR.md#instalar-a-partir-de-um-clone-local).
>
> Seu Hermes Desktop usa um gateway remoto? [Atualize os dois lados juntos](docs/MANUAL.pt-BR.md#hermes-desktop-conectado-a-um-gateway-remoto).

## Tour

![Tour pelas telas Visão geral, Todos os quadros ativos, Atividade, Consumo, Alertas, detalhes técnicos, saúde e Dashboard](docs/images/radar-tour.pt-BR.gif)

| Visão geral | Consumo |
| :---: | :---: |
| ![Visão geral com contadores, tarefas em execução e agentes](docs/images/pt/overview.png) | ![Resumo de consumo, barras diárias e divisão por modelo e agente](docs/images/pt/usage.png) |
| **Atividade** | **Alertas** |
| ![Linha do tempo com filtros de período e agente](docs/images/pt/activity.png) | ![Tipos de alerta, limites e perfis silenciados](docs/images/pt/alerts.png) |

<details>
<summary><b>Mais imagens</b>: painel, detalhes técnicos, saúde, barra de status, Dashboard e demonstração</summary>

<br/>

| Painel lateral | Detalhes técnicos | Avisos de saúde |
| :---: | :---: | :---: |
| ![Painel lateral de um quadro](docs/images/pt/dock.png) | ![Detalhes de tokens, ferramentas e subagentes](docs/images/pt/details.png) | ![Possível loop, agente travado e tarefa bloqueada](docs/images/pt/health.png) |

**Cartão da barra de status**

![Cartão da barra de status com agentes em execução e totais](docs/images/pt/popover.png)

**Aba Dashboard**

![Aba Dashboard com fluxo ao vivo, membros da equipe e alertas de troca de modelo](docs/images/pt/dashboard.png)

**Modo demonstração**

![Modo demonstração com agentes simulados](docs/images/pt/demo.png)

</details>

<sub>Todas as imagens mostram os componentes reais do plugin com dados simulados. Nenhuma mostra um host, quadro ou perfil real do Hermes.</sub>

## Onde usar

| Lugar | O que você tem |
| :--- | :--- |
| **Hermes Desktop e Webapp** | Painel lateral (`Auto`, `Fixo` ou `Oculto`), página completa, botão na barra de título, cartão na barra de status e alertas |
| **Dashboard** | Aba **Team Radar** com fluxo ao vivo, equipe e trocas de modelo |
| **Chat** | `/radar`, `/radar meu-quadro`, `/radar boards` |
| **Terminal** | `hermes radar`, com `--board`, `--json` e `--locale pt` |

## Seguro por padrão

- **Somente leitura.** Os bancos são abertos com `?mode=ro`. O plugin nunca para, repete ou edita um agente ou tarefa.
- **Local.** Não faz chamadas de rede externas e não tem telemetria.
- **Privado.** Não lê credenciais e nunca mostra prompts, argumentos ou resultados de ferramentas.

Avisos de loop, travamento e troca de modelo são heurísticas: servem para você conferir, não como prova. Os custos são estimativas. [Veja os detalhes e limites →](docs/MANUAL.pt-BR.md#limitações-e-compatibilidade)

## Manual

| Assunto | Assunto |
| :--- | :--- |
| [Instalação](docs/MANUAL.pt-BR.md#instalação) | [Histórico de atividade e uso](docs/MANUAL.pt-BR.md#histórico-de-atividade-e-uso) |
| [Telas e modos do painel](docs/MANUAL.pt-BR.md#visualizações-e-interfaces) | [Arquitetura](docs/MANUAL.pt-BR.md#arquitetura-e-fluxo-de-dados) |
| [Status de saúde](docs/MANUAL.pt-BR.md#status-de-saúde) | [Quadro não encontrado?](docs/MANUAL.pt-BR.md#detalhes-de-resolução-do-quadro-e-integração-com-o-host) |
| [Limites e alertas](docs/MANUAL.pt-BR.md#limites-sinais-e-alertas) | [Desenvolvimento e testes](docs/MANUAL.pt-BR.md#desenvolvimento-e-validação) |

## Contribuir

Issues e pull requests são bem-vindos em português ou inglês. Inclua testes quando mudar um comportamento; [esta seção](docs/MANUAL.pt-BR.md#desenvolvimento-e-validação) mostra como rodá-los.

Obrigado a [@copystring](https://github.com/copystring) por **Todos os quadros ativos**.

## Licença

[MIT](LICENSE). Criado por [@pricioricardo](https://github.com/pricioricardo) para a comunidade do Hermes Agent.
