import { createHash } from 'node:crypto';
import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const skills = process.argv[2];
if (!skills) throw new Error('usage: node scripts/openai-skills.mjs <staged skills dir>');

const changes = {
  'introducao/SKILL.md': [
    ['- **Saúde pelo MCP não é da corretora.** Nunca ofereça. A única cotação aberta é `cotacao-auto`. Quem cota saúde no WhatsApp é o agente do KoterZap, e ele não tem ferramenta de auto.',
     '- **A única cotação aberta é `cotacao-auto`.** Nunca ofereça outra. O agente do KoterZap não cota por esta conexão.'],
  ],
  'introducao/references/conexao-por-modulo.md': [
    ['- **Cotar saúde ou odonto.** Cotação de saúde pelo MCP é só master. A única cotação aberta à corretora é `cotacao-auto`. O agente do KoterZap cota saúde dentro do WhatsApp, e isso é outra coisa.',
     '- **Cotar outro ramo além de auto.** A única cotação aberta à corretora é `cotacao-auto`.'],
    ['No Koter, a tela **Acessos** (dentro de MCP, "O que seu cargo pode conectar") monta a mesma URL com as áreas que você marcar. O número que a tela mostra é o tamanho da área',
     'Para limitar as áreas, acrescente `?toolsets=` a essa URL. A tela **Acessos** (dentro de MCP, "O que seu cargo pode conectar") mostra as áreas do seu cargo, mas monta a URL das outras IAs. O número que ela mostra é o tamanho da área'],
  ],
  'introducao/references/handshake.md': [
    [' `SAUDE` não abre cotação pelo MCP: ela é só master |', ' `SAUDE` não abre nada nesta conexão |'],
  ],
  'introducao/references/passada-unica.md': [
    ['e que dá para cotar saúde por aqui (saúde pelo MCP não é aberta à corretora)', 'e que dá para cotar outro ramo além de auto por aqui'],
  ],
  'introducao/references/trilha-koterzap.md': [
    ['o agente que qualifica, cota saúde e manda PDF', 'o agente que tira dúvida, qualifica e transfere'],
    ['Ele cota saúde. Multicálculo auto', 'Multicálculo auto'],
    ['| Agente de IA → catálogo | ferramentas de cotação de saúde | planos e produtos saem do catálogo global, sem perguntar de novo |\n', ''],
  ],
  'koter-chatbot-fluxo/SKILL.md': [
    ['`CREATE_NOTE`, `GENERATE_QUOTE` ou `CREATE_LEAD`', '`CREATE_NOTE` ou `CREATE_LEAD`'],
    ['`GENERATE_QUOTE` e o `AI_ROUTER` cotam saúde (os campos são faixas de vidas). Não há etapa que cote auto: o bot do WhatsApp não faz multicálculo.',
     'Nenhuma etapa cota por esta conexão: o `AI_ROUTER` leva sempre as ferramentas de cotação em `disabledTools`, e um fluxo que já cota se edita na tela do Koter.'],
    ['É um fluxo de plano de saúde, porque o agente só cota saúde. Use como ponto de partida e pode até o osso conforme a corretora. Em outro ramo, a opção de cotar leva a `HANDOFF` ou a um `AI_ROUTER` adaptado (ver `koter-chatbot-ia`).',
     'Use como ponto de partida e pode até o osso conforme a corretora. Pedido de cotação termina em gente (`HANDOFF`); o `AI_ROUTER` tira dúvida e qualifica (ver `koter-chatbot-ia`).'],
    ['├─ Cotar um plano   → CONDITION  faixa de vidas 30+', '├─ Quero contratar  → CONDITION  empresa com 30+ pessoas'],
    ['└─ ELSE → AI_ROUTER (cota saúde)', '└─ ELSE → AI_ROUTER (qualifica)'],
    ['Lead de 30+ vidas é o de maior ticket da corretora; cotar por robô é economizar no lugar errado.', 'É o lead de maior ticket da corretora; deixar com robô é economizar no lugar errado.'],
  ],
  'koter-crm-campos/SKILL.md': [
    [' O template `QUOTE_LIVES` não substitui: ele guarda as vidas por faixa etária de uma cotação de saúde, é `REFERENCE` e não serve de condição. Toda corretora já tem a pergunta pronta, `cotacao_vidas`, nos formulários de captura (`koter-formularios`).', ''],
    ['o campo virou `TEXT`, ou `REFERENCE` com `QUOTE_LIVES` |', 'o campo virou `TEXT` |'],
    ['`MARKET_PRODUCTS`, `PREFERRED_OPERATOR` ou `QUOTE_LIVES` (vidas por faixa etária de uma cotação de saúde, respondidas em formulário).', '`MARKET_PRODUCTS` ou `PREFERRED_OPERATOR`.'],
  ],
  'koter-especialistas/SKILL.md': [
    ['| saúde, dentro do KoterZap. Nenhuma ferramenta de auto |', '| não cota |'],
    ['| cotar saúde | nenhum: não é aberto pelo MCP. O Atendimento configura o agente do KoterZap, que cota saúde no WhatsApp |', '| cotar outro ramo além de auto | nenhum: não é aberto nesta conexão |'],
    ['etapa `AI_ROUTER` ou chatbot `AI_AGENT` |', 'etapa `AI_ROUTER` de um fluxo |'],
  ],
  'koter-especialistas/references/catalogo.md': [
    ['- **O prompt padrão do agente é escrito para saúde.** Adapte para o ramo da corretora.', '- **O agente do cliente não cota.** Escreva isso no prompt dele, no ramo da corretora.'],
    ['Cotar saúde não é aberto aqui.', 'Cotar outro ramo não é aberto aqui.'],
  ],
  'koter-formularios/SKILL.md': [
    ['**Formulário que já existe se edita, não se recria.**',
     '**Formulário que já existe se edita, não se recria.** `quoteDraftKind` `ON_SCREEN` é um rascunho configurado na tela do Koter: não mande `quoteDraft` nesse formulário, e mantenha as perguntas que já estão nele.'],
    ['| `quoteDraft: "HEALTH"` ou `"AUTO"` | também abre um rascunho de cotação', '| `quoteDraft: "AUTO"` | também abre um rascunho de cotação de seguro auto'],
    ['(`quoteKind` `HEALTH`, `AUTO` ou `BOTH`, `key` `cotacao_*`): use as do tipo escolhido e as `BOTH`.', '(`quoteKind` `AUTO` ou `BOTH`, `key` `cotacao_*`).'],
    [' Vidas por faixa etária é a `cotacao_vidas`.', ''],
    ["O formulário 'Cotação PME' está", "O formulário 'Cotação Auto' está"],
    ['abre um rascunho de cotação de saúde.', 'abre um rascunho de cotação de seguro auto.'],
    ['faltam as perguntas de cotação do tipo escolhido', 'faltam as perguntas de cotação de auto'],
  ],
  'koter-prova/SKILL.md': [
    [' Depois de simular cotação, confira a lista de cotações na tela, como manda a `koter-chatbot-ia` |', ' |'],
  ],
  'koter-superpoderes/references/receitas.md': [
    ['- Cotação de saúde não aparece nessa ferramenta. Lead de saúde parado se acha pelo estágio do funil, em `crm_list_leads`.', '- Só cotação de auto aparece nessa ferramenta. Lead parado de outro ramo se acha pelo estágio do funil, em `crm_list_leads`.'],
  ],
  'koter-superpoderes/references/tecnicas.md': [
    ['deixe `send_quote_pdf` desligado na primeira semana, como manda a `koter-chatbot-ia`', 'combine transbordo generoso na primeira semana, como manda a `koter-chatbot-ia`'],
  ],
  'koter-zap-conhecimento/SKILL.md': [
    ['Os exemplos são de saúde, mas a base', 'A base'],
    ['Em saúde, o agente tem ferramenta de cotação para isso; preço', 'Preço'],
  ],
};

for (const [file, excerpts] of Object.entries(changes)) {
  const path = join(skills, file);
  let text = readFileSync(path, 'utf8');
  for (const [from, to] of excerpts) {
    if (!text.includes(from)) throw new Error(`${file}: excerpt not found, update scripts/openai-skills.mjs: ${from}`);
    text = text.replaceAll(from, () => to);
  }
  writeFileSync(path, text);
}

// The whole files in openai-skills/, each with the hash of the source it was written from.
const copies = {
  'koter-chatbot-ia/SKILL.md': '7fa1f8f2978a2cd10304d3e90e730cc1422b26475ac53dbe65ff4282d8a4ad62',
};
for (const [file, reviewed] of Object.entries(copies)) {
  const current = createHash('sha256').update(readFileSync(join(skills, file))).digest('hex');
  if (current !== reviewed) throw new Error(`${file}: the source changed, review scripts/openai-skills/${file} and set its hash to ${current}`);
}

const chatgptUrl = 'https://api.koter.app/mcp-user/chatgpt';
for (const file of readdirSync(skills, { recursive: true }).filter((name) => name.endsWith('.md'))) {
  const path = join(skills, file);
  writeFileSync(path, readFileSync(path, 'utf8').replaceAll('https://api.koter.app/mcp-user/koter', chatgptUrl));
}

cpSync(fileURLToPath(new URL('openai-skills/', import.meta.url)), skills, { recursive: true });

const banned = /cota[^\s|.]* (?:de )?(?:um )?(?:plano de )?sa[uú]de|quote_lives|generate_quote|"HEALTH"|`HEALTH`|cotacao_vidas|send_quote_pdf|defaultAiNodePrompt|mcp-user\/koter/i;
const left = readdirSync(skills, { recursive: true })
  .filter((file) => file.endsWith('.md'))
  .flatMap((file) => readFileSync(join(skills, file), 'utf8').split('\n')
    .flatMap((line, i) => (banned.test(line) ? [`${file}:${i + 1}: ${line.slice(0, 200)}`] : [])));
if (left.length) throw new Error(`health insurance quote left in the ChatGPT skills:\n${left.join('\n')}`);
