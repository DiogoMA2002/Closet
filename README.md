# Closet

Um armário pessoal no browser: fotografias, categorias, cores, estações, ocasiões, etiquetas e outfits.

## Executar

Usar Node **24.22.0**, indicado em `.nvmrc`.

```powershell
npm ci
npm run dev
```

Abrir o endereço apresentado pelo Vite, normalmente `http://localhost:5173/`.

```powershell
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Os testes Playwright iniciam o preview do build automaticamente e verificam computador e viewport móvel. É necessário executar o build antes. Para usar o Edge instalado no Windows:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm run test:e2e
```

## Dados e privacidade

### Experimentar com dados de exemplo

O ficheiro `examples/closet-demo.json` contém 10 peças fictícias com ilustrações e 3 outfits prontos. Em **Dados e etiquetas → Importar backup**, selecionar esse ficheiro e confirmar. A importação substitui o armário atual: exportar primeiro qualquer conteúdo que se queira manter.

Em **Outfits**, abrir uma combinação para ver e alterar as peças selecionadas. Para criar outra, usar **Criar outfit**, indicar nome e selecionar as peças.

Para regenerar o backup sem serviços externos: `node scripts/generate-demo.mjs`.

### Montagem visual de outfits

No editor de outfits, a prancha de composição permite organizar as peças selecionadas:

- Arrastar uma peça com rato ou toque para a posicionar.
- Selecionar uma peça e ajustar posição e tamanho pelos controlos; também é possível usar teclado.
- Alterar a ordem das camadas para sobrepor peças e escolher o fundo da prancha.
- Repor a distribuição inicial sem alterar as peças selecionadas.
- A seleção inicial distribui-se automaticamente até ao primeiro ajuste manual. Depois de ajustares a composição, adicionar ou retirar peças mantém as posições das restantes.

**Guardar outfit** persiste a composição e o cartão passa a mostrar essa disposição. **Cancelar** descarta as alterações do editor. Os outfits antigos continuam válidos e usam a colagem anterior até serem guardados com composição.

Posições e tamanhos são relativos a uma prancha 4:5, para preservar o resultado em diferentes ecrãs. As fotografias mantêm o respetivo conteúdo; não existe remoção automática de fundo. Composições, fundos e ordem de camadas acompanham os backups. Backups antigos sem composição continuam a importar.

### Sugestões automáticas de outfits

Usar **Sugerir outfits**, escolher mood, estação e ocasião e selecionar **Gerar sugestões**. São propostas até três combinações diferentes a partir das peças existentes, sem IA, chamadas externas ou custos de API.

- A base é um vestido ou uma parte de cima com calças/saia, sempre com calçado. Casaco e acessório são opcionais; no inverno é obrigatória uma camisola ou casaco.
- A estação e a ocasião excluem peças explicitamente classificadas para outros contextos. Valores em branco são considerados versáteis.
- O mood é uma preferência: definir **Mood / estilo** nas peças melhora a ordenação. Peças antigas continuam utilizáveis; etiquetas como “clássico”, “básico” e “confortável” também ajudam.
- A pontuação favorece paletas neutras com poucos contrastes ou, no mood Criativo, maior variedade de cores. É uma regra simples, não uma análise visual ou garantia de compatibilidade estética.
- Marcar um outfit como favorito aumenta a preferência pelas suas peças. Combinações já guardadas recebem uma penalização para favorecer novas opções.
- **Gerar outras sugestões** evita repetir combinações da mesma ronda. **Recomeçar ronda**, alterar filtros ou reabrir o diálogo permite voltar às anteriores. Poucas peças podem produzir menos de três opções.
- **Trocar peça** procura outra peça compatível com a mesma função; se não existir, a aplicação informa. **Editar combinação** abre o editor manual para ajustar nome e peças antes de guardar.
- As sugestões só são persistidas quando se guarda um outfit. Moods e favoritos acompanham os backups; os ficheiros anteriores continuam a importar.

### Armazenamento

React + TypeScript + Vite; IndexedDB através de `idb` para registos e fotografias; localStorage apenas para preferências. Sem backend, contas, analytics ou carregamento de fotografias para terceiros.

Cada origem e perfil de browser tem o seu armário. Outros visitantes não consultam as tuas peças. Quem utilizar o mesmo perfil no mesmo dispositivo poderá vê-las. O armazenamento não é cifrado pela aplicação. Sites diferentes na mesma origem GitHub Pages não ficam isolados pelo caminho do repositório.

Limpar dados do site, utilizar modo privado ou mudar de origem pode fazer perder o acesso aos dados. Em **Dados e etiquetas**, exportar backups JSON completos e importar noutro browser. O limite de backup é **100 MiB**. A importação substitui o armário após confirmação e validação; não combina coleções. Os pedidos de armazenamento persistente podem ser recusados pelo browser.

Fotografias JPG, PNG e WebP até **15 MiB** são otimizadas para até 1400 px na maior dimensão. Guarda os originais à parte se precisares deles. Cancelar o formulário não grava fotografias. Eliminar uma peça remove-a dos outfits, preservando os outfits vazios para revisão.

## Publicar no Cloudflare Workers

O site usa Workers Static Assets, com `cloudflare.config.ts`, a CLI oficial `cf` e o plugin Cloudflare para Vite. O caminho base é `/`. O código e os testes continuam no GitHub; a publicação usa Cloudflare em vez de GitHub Pages.

Endereço configurado: https://closet.diogoma2002.workers.dev/

### Publicação local

Usar Node **24.22.0**, indicado em `.nvmrc`. A CLI Cloudflare tem uma sessão própria, independente do MCP do Codex.

```powershell
npx cf auth login
npm run build
npm run deploy:check
npm run deploy
```

`build` executa os tipos e gera o Build Output em `.cloudflare/output/`. `deploy:check` valida sem publicar. `deploy` publica esse mesmo build, sem o reconstruir.

Os testes de browser usam `vite preview`, que executa o build no runtime Cloudflare. Os testes unitários têm configuração separada em `vitest.config.ts`.

### Publicação automática pelo GitHub Actions

O workflow `.github/workflows/ci.yml` executa tipos, testes unitários, build, dry run e testes de browser. Apenas depois publica o mesmo artefacto, em pushes ou execução manual de `main`. Pull requests não recebem credenciais nem publicam.

É necessário configurar dois repository secrets no GitHub:

1. Em Cloudflare, criar um API token para publicação, usando o modelo **Edit Cloudflare Workers**, limitado à conta pretendida e às permissões necessárias. Para este site estático, não são necessários acesso a DNS, bases de dados, R2 ou gestão de outros tokens. O token deve permitir publicar Workers; a identificação da conta pode exigir leitura de configurações da conta.
2. No repositório GitHub, abrir **Settings → Secrets and variables → Actions → New repository secret**.
3. Guardar o token como **CLOUDFLARE_API_TOKEN**.
4. Guardar o ID da conta como **CLOUDFLARE_ACCOUNT_ID**. Encontrar o Account ID no dashboard Cloudflare; o domínio não é o ID.
5. Criar/configurar o environment **cloudflare-production**, limitar a publicação a `main` e proteger a branch com o check **Verificar e compilar**, quando disponível.
6. Fazer commit e push das alterações do projeto e executar **Actions → CI e publicação → Run workflow → main**.

Nunca colocar tokens no código, no workflow, em backups ou em mensagens do chat. O OAuth local e o MCP não autenticam o runner do GitHub; os secrets são necessários para CI.

O workflow anterior de Pages foi substituído. Não é necessário apagar o website pessoal nem alterar o seu domínio. A publicação antiga do Closet em Pages pode continuar disponível até ser desativada nas definições desse repositório.

### Transferir o armário antigo

Antes de mudar de endereço, exportar o armário no site antigo e importar no novo. IndexedDB é separado por origem: os dados do endereço GitHub Pages não aparecem automaticamente no endereço `workers.dev`. A importação substitui o armário do destino mediante confirmação.

Referências: [Cloudflare CLI em CI](https://developers.cloudflare.com/cf/ci/), [React no Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/).

## Migração desktop

A versão web substitui o código Electron. Não altera nem apaga o antigo `closet.db` ou a pasta de imagens do perfil Electron. A importação disponível aceita backups da versão web; ainda não existe importador de SQLite desktop.

O diretório antigo `out/`, caso exista, é um build anterior ignorado pelo Git e não é usado pela aplicação web. A produção atual é o Build Output em `.cloudflare/output/`.

Ver `REQUISITOS.md` para âmbito e decisões futuras, incluindo contas/sincronização e personalização de categorias. Para voltar a uma versão anterior, verificar primeiro a compatibilidade com a versão da base IndexedDB e exportar um backup; não apagar o armazenamento para resolver incompatibilidades. Versões anteriores à montagem visual podem ignorar a composição; usar uma versão atual para a preservar na edição e nos backups.
