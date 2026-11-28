# Closet

Um armário pessoal no browser: fotografias, categorias, cores, estações, ocasiões, etiquetas e outfits.

## Executar

Usar Node **24.13.0**, indicado em `.nvmrc`.

```powershell
npm ci
npm run dev
```

Abrir o endereço apresentado pelo Vite, normalmente `http://localhost:5173/closet/`.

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

Em **Outfits**, abrir uma combinação para ver e alterar as peças selecionadas. Para criar outra, usar **Criar outfit**, indicar nome, selecionar peças e guardar. A primeira versão apresenta uma colagem automática de até quatro imagens; o nome de todas as peças fica no cartão. Ainda não existe arrastar, sobrepor ou posicionar livremente as peças.

Para regenerar o backup sem serviços externos: `node scripts/generate-demo.mjs`.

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

## Publicar no GitHub Pages

O workflow já existe em `.github/workflows/ci.yml`:

1. Criar um repositório GitHub com branch `main`. Para Pages no plano gratuito, usar um repositório público.
2. Enviar o projeto e o lockfile. `.gitignore` exclui dependências, builds, bases antigas e backups com o nome padrão. Não adicionar fotografias ou backups pessoais com outros nomes.
3. No GitHub, abrir **Settings → Pages → Build and deployment → Source → GitHub Actions**.
4. Enviar uma alteração para `main` ou executar **Actions → CI e publicação → Run workflow**.
5. Consultar a execução: tipos, testes, build e testes de browser devem passar antes do job de publicação.
6. Abrir o URL devolvido pelo deployment, normalmente `https://UTILIZADOR.github.io/REPOSITORIO/`.

O workflow calcula o caminho base a partir do nome do repositório. Para um domínio próprio, definir a variável de repositório **SITE_BASE_PATH** com `/` em **Settings → Secrets and variables → Actions → Variables**, além de configurar o domínio em Pages. Se o nome de utilizador/repositório contiver maiúsculas, confirmar o cálculo para sites na raiz de `UTILIZADOR.github.io` e definir a variável se necessário.

Para testar outro caminho localmente, definir `VITE_BASE_PATH` antes de compilar e manter o mesmo valor nos testes:

```powershell
$env:VITE_BASE_PATH = '/nome-do-repositorio/'
npm run build
npm run test:e2e
```

Pull requests executam os checks sem publicar. Apenas `main` publica. A publicação usa o token automático do GitHub, sem token pessoal. Configurar o environment `github-pages` para permitir `main` e, quando disponível, proteger essa branch exigindo o check **Verificar e compilar**.

A pasta ainda precisa de ser associada ao teu repositório. Exemplo, substituindo o URL antes de executar:

```powershell
git init -b main
git add .
git commit -m "Migrate Closet to web"
git remote add origin https://github.com/UTILIZADOR/REPOSITORIO.git
git push -u origin main
```

Referências: [Vite e Pages](https://vite.dev/guide/static-deploy.html), [workflows de Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Migração desktop

A versão web substitui o código Electron. Não altera nem apaga o antigo `closet.db` ou a pasta de imagens do perfil Electron. A importação disponível aceita backups da versão web; ainda não existe importador de SQLite desktop.

O diretório antigo `out/`, caso exista, é um build anterior ignorado pelo Git e não é usado pela aplicação web. A produção atual é `dist/`.

Ver `REQUISITOS.md` para âmbito e decisões futuras, incluindo contas/sincronização, personalização de categorias e composição livre de outfits. Para voltar a uma versão anterior, verificar primeiro a compatibilidade com a versão da base IndexedDB e exportar um backup; não apagar o armazenamento para resolver incompatibilidades.
