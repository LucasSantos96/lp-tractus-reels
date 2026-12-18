# Como regerar o guia

O `index.html` da raiz é o guia pronto (arquivo único, com imagens embutidas). Aqui ficam só os insumos.

## Automático (a cada release)

Cada tag `vX.Y.Z` do app roda, no `ci-release.yml` de `LucasSantos96/tractusreels`:

1. `guia-prints`: build do app na tag, este `guia-equipe-prints.cy.ts` e os e2e `automations-and-metrics`,
   `profiles-interview-assistant` e `radar-and-scripts` (prints 1440x960, tema escuro), depois `build.py`.
2. `guia`: troca o `index.html` pelo novo e acerta versão e links dos instaladores (cada botão só muda se a Release
   tem o instalador daquele sistema e nunca volta de versão). Se os prints falharem, só versão e links mudam.

Então basta editar o texto em `fonte.html` (e o spec, se uma tela mudar) aqui: a próxima release já publica.
Os links do `fonte.html` podem ficar numa versão antiga; o job troca versão e repositório.

## À mão

1. No repositório do app, copie `guia-equipe-prints.cy.ts` para `cypress/prints/` e rode `npm run build`.
2. Gere os prints:
   `npx start-server-and-test e2e:serve http://127.0.0.1:3123 "cypress run --browser electron --config specPattern=cypress/{e2e,prints}/**/*.cy.ts --spec cypress/prints/guia-equipe-prints.cy.ts,cypress/e2e/automations-and-metrics.cy.ts,cypress/e2e/profiles-interview-assistant.cy.ts,cypress/e2e/radar-and-scripts.cy.ts"`
3. Coloque `fonte.html` e `build.py` em `docs/release/guia-da-equipe/` do app e rode
   `python3 docs/release/guia-da-equipe/build.py` (precisa do Pillow). Sai em `docs/release/guia-da-equipe.html`.
4. Troque versão e links à mão antes de publicar (o job `guia` faz isso sozinho na release).
