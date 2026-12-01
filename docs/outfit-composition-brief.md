# Composição visual de outfits

Início: 28 de novembro de 2026. Atualização: 1 de dezembro de 2026. Estado: implementação concluída e validada localmente; código revisto independentemente no commit `b1d2818`, sem bloqueios funcionais ou de integridade. CI do PR em curso; integração e publicação não realizadas.

## Resultado

Permitir organizar as peças selecionadas numa prancha responsiva, movê-las e redimensioná-las com rato ou toque, ajustar por controlos de teclado, gerir sobreposição e guardar a composição. Os cartões de outfits devem apresentar a composição guardada. Cancelar não grava alterações. As sugestões continuam a abrir no mesmo editor.

## Contrato de dados e interface

Campo opcional `Outfit.composition` com `version: 1`, `background: 'paper' | 'sage' | 'sand'` e `items: { pieceId: string; x: number; y: number; width: number }[]`.

A prancha tem proporção 4:5. Cada item usa a mesma proporção: posição e tamanho são percentagens da prancha; `width` representa também a percentagem da altura ocupada. O tamanho varia entre 12 e 65; x/y variam entre 0 e `100 - width`. A ordem dos itens define as camadas, do fundo para a frente. Não são necessárias dependências novas.

O módulo `src/composition.ts` exporta `createComposition(pieceIds)`, `syncComposition(composition, pieceIds)` e `validateComposition(value, pieceIds)`. A sincronização preserva posições, remove peças desmarcadas e adiciona novas peças com posições iniciais. A validação externa rejeita números não finitos, valores fora de limites, versões/fundos desconhecidos e IDs em falta, repetidos ou externos ao outfit. Backups antigos sem composição continuam válidos.

## Responsabilidades

- Code: `src/model.ts`, novo `src/composition.ts`, `src/storage.ts`, `src/backup.ts`, novos testes unitários de composição.
- Design: novo compositor React e estilos próprios, `src/Editor.tsx`, `src/App.tsx`, eventual extensão de `src/components.tsx` e testes de browser em ficheiro separado.
- Coordenador: instruções, briefing, integração, documentação e validação final. Não altera ficheiros atribuídos durante o trabalho dos agentes.
- Audit: leitura do commit integrado final; revisão de compatibilidade, validação, interação e evidências.

## Aceitação e verificações

1. Selecionar peças e obter uma composição inicial; adicionar ou retirar peças mantém o restante trabalho.
2. Mover, redimensionar e alterar camadas sem sair da prancha. Disponibilizar controlos acessíveis e reposição da composição.
3. Guardar, recarregar e editar preserva a composição; cancelar preserva o estado guardado.
4. Cartões usam a composição quando existe; outfits antigos mantêm funcionamento.
5. Exportar e importar mantém posições, fundo e camadas; importação inválida não altera os dados existentes.
6. Apagar uma peça remove-a também da composição sem apagar o outfit.
7. Verificar tipos, testes unitários, build, dry run e testes de browser. Inspecionar visualmente computador e viewport móvel.

A compatibilidade e interação são os objetivos; não existem metas de desempenho medidas nesta fase. Não alterar o workflow ou dependências. A entrega é uma branch verificável; integrar em `main` desencadeia publicação e exige autorização para essa integração.

## Verificação local

Em 1 de dezembro de 2026, o coordenador executou o build, dry run de publicação, testes unitários e percursos de browser no build Cloudflare, com Node 24.22.0 e Edge headless. Resultado: 49 testes unitários e 19 testes de browser passaram; o caso de toque é omitido no projeto desktop e executado no perfil móvel. Estes testes não substituem a verificação num dispositivo físico nem constituem publicação em produção.

A revisão de interação corrigiu o cálculo do redimensionamento para permitir redução horizontal, evitou validação nativa incompatível com coordenadas fracionárias e limitou a prancha à altura utilizável. O teste móvel passou a garantir que o controlo de redimensionamento está visível antes de iniciar outro gesto após alterar o tamanho.

A revisão independente identificou um possível desvio de proporção da pré-visualização em cartões estreitos. O coordenador confirmou-o com um teste no build anterior: falhou. Após conter a prancha nas duas dimensões, o teste passou em larguras de 1500 px e 390 px, juntamente com os restantes percursos. Uma nova auditoria de leitura confirmou a correção no commit `b1d2818` e executou tipos e 49 testes unitários de forma independente. Identificou uma clarificação documental sobre a distribuição automática antes do primeiro ajuste manual; o README foi corrigido sem alterar o código auditado.
