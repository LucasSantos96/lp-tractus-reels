# Como regerar o guia

O `index.html` da raiz é o guia pronto (arquivo único, com imagens embutidas). Aqui ficam só os insumos.

1. No repositório do app, copie `guia-equipe-prints.cy.ts` para `cypress/prints/` e rode `npm run build`.
2. Gere os prints (1440x960, tema escuro):
   `npx start-server-and-test e2e:serve http://127.0.0.1:3123 "cypress run --browser electron --config specPattern=cypress/prints/guia-equipe-prints.cy.ts"`
   Os prints das áreas (Métricas, Meu Perfil, Ideias Virais, Roteiros, Automações) saem dos e2e
   `automations-and-metrics`, `profiles-interview-assistant` e `radar-and-scripts` (rode com `--spec a,b,c`).
3. Coloque `fonte.html` e `build.py` em `docs/release/guia-da-equipe/` do app e rode `python3 docs/release/guia-da-equipe/build.py`.
4. O `fonte.html` ainda traz os links da v1.5.0: o job `guia` do CI e o `sed` de publicação trocam links e versão.
