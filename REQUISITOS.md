# Requisitos do projeto Closet — aplicação web

Data: 28 de novembro de 2026.
Estado: primeira implementação web criada. React + TypeScript + Vite, IndexedDB, gestão de peças/outfits, backups e workflow encontram-se no projeto. Publicação real pendente de repositório GitHub e ativação de Pages. Este documento mantém os requisitos de evolução; não constitui um registo de todos os testes executados.

## 1. Objetivo

Criar uma aplicação web para gerir um armário pessoal: carregar fotografias de peças de roupa, categorizá-las de várias maneiras, pesquisar e filtrar o armário e montar outfits reutilizáveis.

A aplicação deve funcionar no browser, em computador e telemóvel, sem instalação de uma aplicação desktop. O código deve ficar num repositório GitHub, com validação e publicação automatizadas através de GitHub Actions.

## 2. Ponto de partida

O projeto existente usa Electron, React, electron-vite e SQLite local. Já contém criação, listagem e eliminação de peças, seleção de fotografias, categorias, cor, estação e notas.

Estas funcionalidades constituem a referência para a migração. O acesso por IPC, o sistema de ficheiros do Electron, o protocolo de imagens local e `node:sqlite` não podem ser usados diretamente no browser.

O código Electron foi substituído pela versão web. Os dados locais antigos não foram alterados e não são importados automaticamente. Os comandos de execução e publicação encontram-se em `README.md`.

## 3. Arquitetura e stack para a primeira versão

Aplicação estática, sem backend nem contas. Cada browser mantém o seu próprio armário. Stack escolhida para esta especificação:

| Camada | Proposta | Finalidade |
| --- | --- | --- |
| Interface | React + TypeScript + Vite | Reutilizar a base React e criar uma aplicação web responsiva. |
| Alojamento do frontend | GitHub Pages | Servir o resultado estático do build. |
| Integração e publicação | GitHub Actions | Validar, compilar e publicar o frontend. |
| Dados e fotografias | IndexedDB através de `idb` | Guardar peças, classificações, outfits e imagens como Blobs, com operações assíncronas e transações. |
| Preferências | localStorage | Guardar apenas pequenos valores, como tema, ordenação e filtros preferidos. |
| Testes | Vitest e Playwright | Verificar regras, persistência e os principais fluxos num browser. |

GitHub Actions é independente da tecnologia de armazenamento: executa os workflows. GitHub Pages serve o site estático. Esta arquitetura permite publicar a aplicação sem gerir servidores nem configurar serviços externos de dados.

IndexedDB será a fonte de verdade do armário. É uma base de dados no próprio browser, sem instalação ou servidor. Suporta dados estruturados e ficheiros/Blobs. localStorage aceita strings, executa operações síncronas e tem um limite pequeno, tipicamente 5 MiB por origem; não deve guardar fotografias nem o armário completo. Não converter imagens em Base64 para as guardar em localStorage.

Limitações assumidas:

- Não existe sincronização automática entre dispositivos, browsers ou perfis.
- Limpar os dados do site, usar navegação privada ou políticas de remoção do browser pode eliminar os dados. Exportação e importação de backups fazem parte da primeira versão.
- As quotas de IndexedDB variam por browser e dispositivo; não prometer capacidade ilimitada ou retenção permanente.
- O armazenamento pertence à origem, não ao caminho do repositório. Usar nomes específicos do Closet evita colisões acidentais, mas não isola scripts de outros sites alojados na mesma origem.
- Alterar domínio, protocolo ou porta pode tornar o armário anterior inacessível no novo endereço. Documentar exportação e importação antes dessa mudança.
- Contas e sincronização ficam para uma eventual fase futura, mantendo a camada de dados separada da interface.

Referências: [IndexedDB e Blobs](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) e [quotas de armazenamento](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).

Electron, electron-vite e as APIs desktop deixam de integrar a versão web. O instalador Windows deixa de fazer parte do âmbito.

## 4. Âmbito funcional

Prioridades: P1 — primeira versão web; P2 — evolução posterior. Os requisitos abaixo descrevem o produto pretendido, não funcionalidades já verificadas na web.

### 4.1. Peças de roupa

| ID | Requisito | Prioridade | Critério de aceitação |
| --- | --- | --- | --- |
| RF-01 | Criar peças com nome e categoria principal obrigatórios. | P1 | Guardar uma peça válida e apresentá-la no armário; rejeitar campos obrigatórios vazios. |
| RF-02 | Carregar uma fotografia por peça, com pré-visualização. | P1 | Selecionar uma imagem no computador ou telemóvel e visualizá-la antes de guardar. |
| RF-03 | Aceitar JPG, JPEG, PNG e WebP até 15 MiB por ficheiro. | P1 | Rejeitar tamanho excessivo e conteúdo inválido com uma mensagem clara. |
| RF-04 | Editar campos e substituir ou remover a fotografia. | P1 | As alterações persistem após recarregar; cancelar preserva os dados anteriores. |
| RF-05 | Apagar peças mediante confirmação. | P1 | A peça deixa de aparecer; as referências em outfits e a imagem são tratadas segundo as regras de eliminação. |
| RF-06 | Listar peças numa grelha com fotografia, nome e classificações. | P1 | Peças sem imagem apresentam uma alternativa visual; existem estados vazio e de carregamento. |
| RF-07 | Guardar notas opcionais. | P1 | As notas podem ser consultadas e editadas. |

### 4.2. Categorização e consulta

| ID | Requisito | Prioridade | Critério de aceitação |
| --- | --- | --- | --- |
| RF-08 | Atribuir uma categoria principal a cada peça. | P1 | Disponibilizar inicialmente Tops, Camisolas, Casacos, Calças, Saias, Vestidos, Calçado e Acessórios. |
| RF-09 | Associar várias cores, estações, ocasiões e etiquetas a uma peça. | P1 | Uma peça pode, por exemplo, ter duas cores, duas estações e as etiquetas “casual” e “trabalho”. |
| RF-10 | Criar, renomear e remover etiquetas pessoais. | P1 | Alterar uma etiqueta atualiza a classificação das peças associadas sem eliminar as peças. |
| RF-11 | Pesquisar peças por nome. | P1 | A pesquisa ignora diferenças entre maiúsculas e minúsculas; limpar recupera os resultados. |
| RF-12 | Combinar filtros por categoria, cor, estação, ocasião e etiqueta. | P1 | Aplicar filtros de dimensões diferentes restringe os resultados; existe uma ação para limpar todos. |
| RF-13 | Ordenar por nome ou data de criação. | P1 | A ordem escolhida é aplicada de forma consistente. |
| RF-14 | Personalizar categorias e listas de classificações. | P2 | Permitir gerir os valores sem perder peças existentes nem deixar referências inválidas. |

### 4.3. Outfits

| ID | Requisito | Prioridade | Critério de aceitação |
| --- | --- | --- | --- |
| RF-15 | Criar um outfit com nome e uma ou mais peças do armário. | P1 | Selecionar peças, ver a combinação e guardar o outfit. |
| RF-16 | Consultar outfits guardados e as respetivas peças. | P1 | Reabrir um outfit após recarregar a página. |
| RF-17 | Editar nome, notas, classificações e peças de um outfit. | P1 | Adicionar e remover peças sem alterar os registos originais do armário. |
| RF-18 | Apagar outfits mediante confirmação. | P1 | Apagar o outfit preserva todas as peças associadas. |
| RF-19 | Filtrar outfits por estação, ocasião e etiqueta. | P1 | Apresentar apenas combinações correspondentes e indicar ausência de resultados. |
| RF-20 | Compor visualmente outfits com posicionamento livre das peças. | P2 | Permitir mover peças e guardar a composição; não é necessário para a primeira versão. |
| RF-26 | Gerar sugestões locais por mood, estação e ocasião. | P1 | Apresentar até três combinações distintas; estação e ocasião respeitam as classificações e a app explica quando faltam peças. |
| RF-27 | Pedir novas sugestões e trocar uma peça sugerida. | P1 | Evitar repetir combinações na mesma ronda; a troca preserva a função da peça e os filtros, informando quando não existe alternativa. |
| RF-28 | Editar e guardar uma sugestão como outfit. | P1 | Só persistir após ação do utilizador; o editor manual permite ajustar nome, peças e classificações. |
| RF-29 | Definir mood nas peças e favoritos nos outfits. | P1 | Favorecer estilos escolhidos, etiquetas relacionadas e peças de outfits favoritos; preservar estes campos nos backups. |

O gerador funciona no browser e não utiliza IA, APIs externas ou serviços pagos. Regras iniciais: vestido ou parte de cima + parte de baixo, calçado obrigatório, casaco/acessório opcionais e camisola/casaco obrigatório no inverno. Cores e moods influenciam a ordenação; não existe análise automática de fotografias. As preferências de estilo são sugestões heurísticas e não impedem utilização de peças antigas sem mood. Campos de estação/ocasião vazios são tratados como versáteis.

### 4.4. Persistência e cópias de segurança

Sem autenticação na primeira versão. Os dados permanecem no browser utilizado.

Cada visitante tem o armário do seu próprio browser e perfil; visitar o mesmo URL noutro computador não permite consultar esse armário. Quem utilizar o mesmo perfil de browser no mesmo dispositivo poderá aceder aos dados. Não existe separação por pessoa dentro desse perfil nem sincronização automática com o telemóvel. Para essa experiência futura serão necessários autenticação e armazenamento remoto com autorização por utilizador.

| ID | Requisito | Prioridade | Critério de aceitação |
| --- | --- | --- | --- |
| RF-21 | Guardar o armário em IndexedDB. | P1 | Dados e imagens permanecem após recarregar e reabrir o mesmo browser, na mesma origem e perfil. |
| RF-22 | Explicar onde os dados ficam guardados. | P1 | Informar que não existe sincronização e que limpar o armazenamento pode eliminar o armário. |
| RF-23 | Tratar armazenamento indisponível ou quota excedida. | P1 | Mostrar erro recuperável, preservar dados anteriores e não apresentar sucesso quando a gravação falha. |
| RF-24 | Exportar e importar peças, classificações, outfits e fotografias. | P1 | Produzir backup completo com versão de formato; validar dados e referências antes de restaurar. |
| RF-25 | Guardar preferências em localStorage. | P1 | Usar valores predefinidos se o armazenamento estiver indisponível ou os valores forem inválidos. |

A importação substitui o armário apenas após confirmação explícita. Preparar e validar todos os dados antes da substituição; aplicar a restauração numa transação que preserve o armário anterior se falhar. Recomendar exportação antes de substituir.

## 5. Modelo de dados pretendido

Todos os identificadores devem ser estáveis. Os registos devem incluir datas de criação e atualização.

| Entidade | Campos e relações principais |
| --- | --- |
| Peça | ID, nome, categoria, cores, estações, ocasiões, etiquetas, notas e referência à fotografia. |
| Fotografia | ID, Blob, tipo, tamanho e relação com a peça. |
| Classificação | ID, dimensão (categoria, cor, estação, ocasião ou etiqueta) e nome. |
| Outfit | ID, nome, notas, estações, ocasiões e etiquetas. |
| Peça do outfit | Relação entre outfit e peça; impedir associações duplicadas no mesmo outfit. |

Regras:

- Uma peça pode pertencer a vários outfits.
- Uma peça tem uma categoria principal e pode ter vários valores nas restantes dimensões.
- A fotografia é opcional na proposta inicial; confirmar se deve ser obrigatória.
- Eliminar um outfit nunca elimina peças do armário.
- Proposta para eliminar uma peça usada em outfits: avisar sobre os outfits afetados e remover apenas as associações dessa peça. Preservar os outfits, incluindo os que fiquem vazios, com indicação de que precisam de revisão.
- A limpeza de fotografias deve evitar ficheiros órfãos e referências quebradas quando uma operação falha.
- Guardar imagens como Blobs em IndexedDB com identificadores estáveis. Criar object URLs apenas para apresentação e libertá-los quando deixarem de ser usados.
- Aplicar alterações relacionadas a peças, imagens e outfits em transações IndexedDB. Versionar o esquema e implementar migrações que preservem os dados existentes.
- Dados e fotografias pessoais não devem ser colocados no repositório GitHub nem incluídos nos artefactos públicos do site.

## 6. Experiência e requisitos não funcionais

- Interface em português, utilizável em telemóvel, tablet e computador.
- Fluxos principais: adicionar peça, categorizar, encontrar peças e montar um outfit.
- Navegação por teclado, foco visível, etiquetas nos campos e alternativas textuais para imagens.
- Estados claros de carregamento, erro, gravação, armário vazio e pesquisa sem resultados.
- Evitar submissões duplicadas e preservar os dados do formulário quando a gravação falha.
- Validar tipos, limites e conteúdo das imagens no browser, incluindo descodificação antes de guardar.
- Não enviar peças ou fotografias para serviços externos. Não apresentar o armazenamento local como cifrado ou protegido por uma conta.
- A primeira versão não exige chaves de API ou credenciais de backend.
- Carregar imagens de forma progressiva e usar versões otimizadas ou miniaturas para evitar descarregar todos os originais na grelha.
- Garantir persistência após recarregar e apresentar erros de armazenamento de forma recuperável.
- Consultar estimativas de utilização/quota e permitir solicitar armazenamento persistente quando suportado. Tratar a recusa sem bloquear a aplicação; o pedido não garante retenção permanente.
- Suportar as versões atuais dos principais browsers de computador e telemóvel; definir a matriz exata antes da validação final.
- Funcionamento offline completo, instalação PWA, partilha pública e análise de fotografias por IA ficam fora da primeira versão. As sugestões automáticas por regras locais estão implementadas.

## 7. GitHub Actions e publicação

### Requisitos de integração contínua

- Versionar código, lockfile e workflows no repositório.
- Executar verificações em pull requests e alterações na branch principal.
- Instalar dependências de forma reproduzível com `npm ci`.
- Executar verificação de tipos, testes relevantes e build de produção; criar os scripts necessários durante a migração.
- Impedir a publicação se as verificações falharem.

### Requisitos de publicação

- Publicar automaticamente o frontend após alterações aprovadas na branch principal, inicialmente `main`, e permitir execução manual do workflow.
- Gerar os ficheiros estáticos de produção e publicá-los no GitHub Pages.
- Configurar a origem do GitHub Pages como GitHub Actions nas definições do repositório.
- Ajustar o caminho base dos recursos ao nome do repositório ou domínio usado.
- Garantir que recarregar uma página interna funciona no alojamento escolhido; para Pages, preferir rotas por hash ou uma solução equivalente explicitamente validada.
- Usar permissões mínimas nos workflows e controlar publicações concorrentes.
- Não exigir configuração de backend ou credenciais externas para executar e publicar a aplicação.
- Versionar migrações IndexedDB; uma publicação não deve apagar nem repor o armário.
- Documentar rollback do frontend e compatibilidade com o esquema local. Uma versão antiga incompatível deve mostrar uma mensagem clara, sem apagar dados.

Referências: [publicação estática com Vite](https://vite.dev/guide/static-deploy.html) e [workflows personalizados para GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## 8. Critérios de aceitação da primeira versão web

1. Abrir o URL publicado num computador e num telemóvel sem instalar Electron.
2. Adicionar, consultar, editar e apagar uma peça com fotografia.
3. Categorizar uma peça em várias dimensões e encontrá-la por pesquisa e filtros combinados.
4. Criar, consultar, editar e apagar outfits sem eliminar as peças que os compõem.
5. Recarregar a página e manter os dados guardados.
6. Rejeitar imagens inválidas ou acima do limite e recuperar de falhas de gravação sem apresentar um sucesso falso.
7. Exportar o armário com imagens e outfits e recuperá-lo noutro browser; uma importação inválida mantém os dados anteriores.
8. Abrir o site no caminho do repositório e recarregar as vistas internas sem erros de recursos ou navegação.
9. Confirmar que um pull request executa as verificações e que um build com falha não é publicado.
10. Confirmar que um push na branch de publicação executa o workflow e disponibiliza a versão correta no URL final.

Estes critérios são verificações futuras; não representam testes já executados.

## 9. Plano de migração

1. Preparar a aplicação estática para GitHub Pages, com IndexedDB para o armário e localStorage para preferências.
2. Converter o projeto Electron para React + Vite web, introduzir TypeScript e remover dependências desktop.
3. Criar uma camada de acesso a dados independente dos componentes da interface.
4. Implementar IndexedDB com `idb`, esquema versionado, fotografias como Blobs e backups completos.
5. Migrar gestão de peças e acrescentar edição, classificações múltiplas, pesquisa e filtros.
6. Implementar a gestão de outfits.
7. Validar os fluxos, acessibilidade, comportamento responsivo e tratamento de falhas.
8. Configurar GitHub Actions, documentar a configuração e validar uma publicação real.

A migração dos dados existentes em SQLite e das fotografias locais deve ser planeada antes de abandonar a versão desktop. Não apagar os dados originais; confirmar se é necessário desenvolver um importador para a primeira versão.

## 10. Decisões em aberto

- Definir o repositório e eventual domínio personalizado para GitHub Pages.
- Escolher o formato de backup e limites de tamanho de importação; incluir versão, metadados e fotografias.
- Confirmar se a fotografia deve ser obrigatória e se uma peça poderá ter várias fotografias numa fase posterior.
- Validar as dimensões de categorização e a personalização das respetivas listas.
- Confirmar a regra de eliminação de peças usadas em outfits.
- Confirmar a necessidade de importar o armário desktop existente.
- Definir dimensões e qualidade das imagens otimizadas e miniaturas.
- Contas e sincronização exigirão nova decisão de arquitetura numa fase futura.

## 11. Estratégia de testes, inspirada no Verso

O Verso é uma referência para organização e validação, não uma stack a copiar integralmente. Usa TypeScript, Vite e Three.js, guarda a biblioteca em localStorage e utiliza um Cloudflare Worker para consultar dados e capas de livros. Os workflows consultados executam CI e medições de desempenho; a configuração de alojamento é Cloudflare, não GitHub Pages.

Para o Closet, manter React e IndexedDB: fotografias próprias exigem uma solução diferente de guardar sobretudo metadados e referências a capas.

### Verificação de tipos e testes unitários

- TypeScript deve verificar tipos sem gerar ficheiros.
- Vitest deve verificar validação de peças, classificações, filtros, ordenação e relações com outfits.
- Testar backups válidos, ficheiros inválidos, versões incompatíveis e referências em falta.
- Testar falhas de gravação e rollback, limpeza de fotografias e migrações de esquema. Pode usar-se `fake-indexeddb` para testes isolados; estes não substituem o browser real.
- Evitar testes que apenas repetem detalhes internos ou verificam que uma função foi chamada, sem confirmar um comportamento útil.

### Testes de integração no browser

- Playwright deve testar criação de peça com fotografia, edição, filtros, montagem de outfit e persistência após recarregar.
- Verificar exportação e importação, eliminação de peça usada em outfits e abertura no caminho base de produção.
- Executar Chromium no CI inicial; rever Firefox, WebKit e dispositivos reais antes da primeira publicação estável.
- Usar dados fictícios e imagens de teste pequenas; nunca carregar o armário pessoal nos artefactos do CI.
- Guardar relatórios e traces de falhas quando a configuração de testes estiver implementada.

### Desempenho

O workflow de desempenho 3D do Verso não é necessário no Closet. Numa fase posterior, medir carregamento e filtragem de uma grelha com muitas fotografias, memória e dimensões dos recursos. Definir limites com medições reais antes de criar um workflow separado; não usar tempos arbitrários de runners como garantia de desempenho em telemóveis.

Referência analisada: [repositório Verso](https://github.com/WhyN0t101/verso), incluindo `package.json`, armazenamento, testes e workflows.

## 12. Guia de configuração do GitHub Actions

O workflow está implementado em `.github/workflows/ci.yml`, com os scripts e testes no projeto. Esse ficheiro é a referência executável; o exemplo abaixo explica a estrutura. O caminho base é calculado a partir do repositório, com possibilidade de definir `SITE_BASE_PATH`. Os testes incluem Chromium e viewport móvel. A publicação no GitHub ainda precisa de repositório, push e ativação de Pages.

### 12.1. Preparar os comandos da versão web

Após a migração, disponibilizar estes scripts no `package.json` e manter o `package-lock.json` atualizado:

```json
{
  "scripts": {
    "dev": "vite",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

Configurar Vitest para os testes unitários e Playwright para os testes de browser, com padrões de ficheiros separados. O Playwright deve iniciar `npm run preview -- --host 127.0.0.1 --port 4173` através de `webServer`, depois do build, e usar a mesma base URL do site. Por exemplo, para um repositório `closet`, usar `http://127.0.0.1:4173/closet/`.

No Vite, definir `base: '/closet/'` se o nome exato do repositório for `closet`. Para um repositório com outro nome, ajustar esse valor e a configuração Playwright. Para domínio próprio ou site na raiz de `UTILIZADOR.github.io`, usar `/`.

### 12.2. Criar o repositório e ativar Pages

1. Criar um repositório GitHub, inicialmente com branch principal `main`. Para usar GitHub Pages com GitHub Free, escolher um repositório público.
2. Antes do primeiro commit, criar `.gitignore` com `node_modules/`, `dist/`, `out/`, ficheiros de ambiente privados, relatórios e resultados de testes. Não adicionar fotografias pessoais, backups nem a base de dados antiga.
3. Inicializar Git nesta pasta, adicionar os ficheiros do projeto, fazer commit e associar o URL do repositório. Esta pasta ainda não era um repositório Git durante a implementação.
4. Enviar a branch `main` para o GitHub.
5. No repositório, abrir **Settings → Pages → Build and deployment → Source → GitHub Actions**.
6. Se Actions estiver desativado por uma política do repositório ou organização, permitir os workflows e as actions oficiais necessárias em **Settings → Actions → General**.

### 12.3. Criar o workflow

Criar `.github/workflows/ci.yml` na raiz do projeto. A proposta abaixo combina verificações e publicação num único workflow, com jobs separados. Assim, a publicação depende dos testes do mesmo commit, sem depender de outro workflow independente.

Os números principais das actions refletem a referência Vite consultada na data deste documento. Na implementação, confirmar compatibilidade e fixar cada action ao SHA completo de uma versão publicada, com atualização controlada das dependências.

```yaml
name: CI e publicação

on:
  pull_request:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  check:
    name: Verificar e compilar
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e -- --project=chromium
      - name: Preparar Pages
        if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
        uses: actions/configure-pages@v6
      - name: Guardar site compilado
        if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
        uses: actions/upload-pages-artifact@v5
        with:
          path: dist

  deploy:
    name: Publicar em Pages
    needs: check
    if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      pages: write
      id-token: write
    concurrency:
      group: github-pages
      cancel-in-progress: false
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Publicar site verificado
        id: deployment
        uses: actions/deploy-pages@v5
```

Criar `.nvmrc` com a versão Node LTS escolhida e validada para o projeto; usar a mesma versão localmente e no CI. O exemplo pressupõe que existe um projeto Playwright chamado `chromium`, testes implementados e produção gerada em `dist/`.

Não usar `pull_request_target` para executar código de contribuições. Pull requests apenas verificam o código; a publicação é exclusiva da branch `main`, com o environment `github-pages` configurado para aceitar essa branch.

### 12.4. Validar e usar no dia a dia

1. Executar localmente instalação, tipos, testes unitários, build e testes de browser.
2. Fazer commit do código, configurações, lockfile e workflow e enviar para `main`.
3. Abrir **Actions → CI e publicação**, selecionar a execução e consultar o primeiro passo que falhar, se existir.
4. Após sucesso do job de publicação, abrir o URL indicado pelo deployment ou por **Settings → Pages**. Para um repositório de projeto, será normalmente `https://UTILIZADOR.github.io/REPOSITORIO/`.
5. Trabalhar depois em branches e abrir pull requests. Configurar proteção de `main` ou um ruleset para exigir o check **Verificar e compilar** antes de permitir merge, quando disponível no plano do repositório.
6. Após merge em `main`, o workflow repete as verificações e publica. Para repetir manualmente, usar **Actions → CI e publicação → Run workflow**, selecionando `main`.

Não é necessário criar um token pessoal para este exemplo: a publicação usa o `GITHUB_TOKEN` automático com as permissões declaradas. O site publica a aplicação, não o conteúdo do armário guardado no browser.

Fontes de configuração: [Vite e GitHub Pages](https://vite.dev/guide/static-deploy.html) e [workflows de Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
