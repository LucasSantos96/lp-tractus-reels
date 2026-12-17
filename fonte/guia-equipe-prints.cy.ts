/// <reference types="cypress" />
/**
 * Prints do guia da equipe (`docs/release/guia-da-equipe.html`): Assistente, Meus Vídeos (lista, Criar de bruto,
 * andamento), Revisar, Conexões e Minha Pasta, no tema escuro, 1440×960.
 * Além do PNG, cada tela grava `<nome>.rects.json` com a posição (em px) dos elementos que o guia marca com números,
 * para os marcadores caírem no lugar certo mesmo se a tela mudar.
 * Spec OPCIONAL, fora da suíte padrão. Rodar à mão, com a UI servida (`npm run build` antes):
 *   npx start-server-and-test e2e:serve http://127.0.0.1:3123 "cypress run --browser electron --config specPattern=cypress/prints/guia-equipe-prints.cy.ts"
 * Saída em `.orca-specs/screens/out/guia-*.png` e `.orca-specs/screens/out/guia-*.rects.json`.
 */
import { studioVideosScenario } from "../support/fake-videos";

const DESKTOP = { width: 1440, height: 960 };
const ANA = { id: "perfilAna01", name: "Ana Fitness", handle: "ana.fit" };
const VIDEOS = studioVideosScenario(ANA.id, "ana");
const OUT_DIR = ".orca-specs/screens/out";

/** Marcadores do guia: chave → seletor CSS do elemento na tela. */
type Targets = Record<string, string>;

/** Grava o print e a posição de cada alvo visível (o primeiro que casar com o seletor). */
function capture(name: string, targets: Targets) {
  cy.document().then((doc) => {
    // Avisos passageiros (toasts) e o foco do último clique não entram no print, exceto o campo em que se digitou.
    const style = doc.createElement("style");
    style.textContent = "[data-sonner-toaster]{display:none!important}";
    doc.head.appendChild(style);
    const active = doc.activeElement as HTMLElement | null;
    if (active && active.tagName !== "TEXTAREA" && active.tagName !== "INPUT") active.blur();
    const rects: Record<string, { x: number; y: number; w: number; h: number } | null> = {};
    for (const [key, selector] of Object.entries(targets)) {
      const el = Array.from(doc.querySelectorAll<HTMLElement>(selector)).find((node) => node.offsetParent !== null);
      const box = el?.getBoundingClientRect();
      rects[key] = box ? { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) } : null;
    }
    cy.writeFile(`${OUT_DIR}/guia-${name}.rects.json`, { viewport: DESKTOP, rects });
  });
  cy.screenshot(`print-guia-${name}`, { capture: "viewport", overwrite: true });
}

describe("Prints do guia da equipe (opcional)", () => {
  beforeEach(() => {
    cy.viewport(DESKTOP.width, DESKTOP.height);
  });

  it("Assistente com roteiros criados na conversa", () => {
    cy.visitStudioWithBridge("/assistente", { profiles: [ANA], withModels: true, videos: VIDEOS });
    cy.getByTestId("assistant-workspace").should("have.attr", "data-profile-id", ANA.id);
    cy.getByTestId("composer-input").type("Crie roteiros para a semana{enter}");
    cy.getByTestId("assistant-reply").last().should("have.attr", "data-status", "completed");
    cy.get("html").should("have.attr", "data-theme", "dark");
    capture("assistente", {
      perfil: '[data-testid="profile-switcher"]',
      menu: '[data-testid="sidebar-nav"]',
      resumo: '[data-testid="assistant-welcome"], [data-testid="assistant-banner-detail"]',
      passos: '[data-testid="run-steps"]',
      resposta: '[data-testid="assistant-reply"] [data-testid="approval-card"], [data-testid="assistant-reply"]',
      ajuste: '[data-testid="reply-adjust"]',
      caixa: '[data-testid="composer-input"]',
      atalhos: '[role="group"][aria-label="Atalhos rápidos"]',
      modelo: '[data-testid="model-selector-trigger"]',
      anexo: '[data-testid="composer-attach"]',
      microfone: 'button[aria-label="Gravar áudio para o Assistente"]',
      contexto: '[data-testid="assistant-inspector"]',
      novoChat: '[data-testid="assistant-new-chat"]',
    });
  });

  it("Meus Vídeos com a fila em andamento", () => {
    cy.visitStudioWithBridge("/meus-videos", { profiles: [ANA], withModels: true, videos: VIDEOS });
    cy.getByTestId("videos-kpi-awaitingApproval").should("contain.text", "03");
    cy.getByTestId("video-row").should("have.length.at.least", 1);
    capture("meus-videos", {
      criar: '[data-testid="create-from-raw-button"]',
      sincronizar: '[data-testid="sync-drive-button"]',
      modoAuto: '[data-testid="auto-mode-toggle"]',
      kpis: '[data-testid="videos-kpis"]',
      pipeline: '[data-testid="video-pipeline"]',
      abas: '[role="tablist"]',
      linhaEditando: '[data-testid="video-row"][data-status="in_production"] [data-testid="video-action-progress"], [data-testid="video-row"][data-status="rendering"] [data-testid="video-action-progress"]',
      miniatura: '[data-testid="video-thumb"]',
      versoes: '[data-testid="video-family-toggle"]',
      instagram: '[data-testid="video-instagram-link"]',
    });
  });

  it("Andamento de um vídeo sendo editado", () => {
    cy.visitStudioWithBridge("/meus-videos", { profiles: [ANA], withModels: true, videos: VIDEOS });
    cy.get('[data-testid="video-row"][data-status="in_production"], [data-testid="video-row"][data-status="rendering"]')
      .first()
      .find('[data-testid="video-action-progress"]')
      .click();
    cy.getByTestId("video-details-drawer").should("be.visible");
    capture("andamento", {
      gaveta: '[data-testid="video-details-drawer"]',
      progresso: '[data-testid="video-details-job-progress"]',
    });
  });

  it("Revisar e Aprovar", () => {
    cy.visitStudioWithBridge("/revisar?video=ana01b", { profiles: [ANA], withModels: true, videos: VIDEOS });
    cy.getByTestId("approval-workspace").should("have.attr", "data-video-id", "ana01b");
    cy.getByTestId("slot-card").should("have.length", 5);
    capture("revisar", {
      fila: '[data-testid="approval-queue-nav"]',
      joia: '[data-testid="approval-good-example"]',
      descartar: '[data-testid="approval-discard"]',
      pedirAjuste: '[data-testid="approval-request-adjust"]',
      aprovar: '[data-testid="approval-approve"]',
      player: '[data-testid="video-player-column"]',
      aberturas: '[data-testid="hook-switcher"]',
      legenda: '[data-testid="caption-editor"], [data-testid="caption-text"]',
      ajuste: '[data-testid="adjustment-request"], [data-testid="adjustment-input"]',
      horarios: '[data-testid="today-slots"]',
    });
  });

  it("Conexões (conta Claude e Drive), Minha Pasta e Criar de bruto", () => {
    cy.visitStudioWithBridge("/conexoes", {
      profiles: [ANA],
      withModels: true,
      withDrive: true,
      withCliAccounts: true,
      cliInstalled: ["anthropic"],
      videos: VIDEOS,
      rawFiles: [
        { id: "rawDrive01", profileId: ANA.id, name: "gravacao-segunda-cozinha.MOV", sizeBytes: 184_000_000, hasTranscript: true, linkedVideosCount: 0 },
        { id: "rawDrive02", profileId: ANA.id, name: "treino-rapido-em-casa.MOV", sizeBytes: 96_500_000, hasTranscript: false, linkedVideosCount: 2 },
      ],
    });
    // Conta Claude pelo app oficial: é ela que libera o Editor autônomo.
    cy.getByTestId("connection-card-anthropic").find('[data-testid="cli-account-login"]').click();
    cy.getByTestId("cli-terminal").find(".xterm-rows").should("contain.text", "O navegador foi aberto para você entrar.");
    cy.getByTestId("cli-account-done").click();
    cy.getByTestId("cli-account-dialog").should("not.exist");
    cy.getByTestId("cli-account-summary").should("contain.text", "Conectado");

    // Pasta do perfil no Drive, vinculada pela Minha Pasta.
    cy.get('[data-testid="sidebar"] [data-testid="nav-item-minha-pasta"]').click();
    cy.getByTestId("minha-pasta-configure").click();
    cy.getByTestId("drive-config-overlay").should("be.visible");
    cy.getByTestId("drive-folder-folderAna01").click();
    cy.getByTestId("drive-link-submit").click();
    cy.getByTestId("drive-provision-result").should("be.visible");
    cy.get("body").type("{esc}");
    cy.getByTestId("drive-config-overlay").should("not.exist");
    cy.getByTestId("minha-pasta-view").should("be.visible");
    cy.getByTestId("minha-pasta-tree").should("be.visible");
    capture("minha-pasta", { arvore: '[data-testid="minha-pasta-tree"]' });

    cy.get('[data-testid="sidebar"] [data-testid="nav-item-conexoes"]').click();
    cy.getByTestId("connections-count-badge").should("be.visible");
    capture("conexoes", {
      claude: '[data-testid="connection-card-anthropic"]',
      drive: '[data-testid="connection-card-google-drive-folder"]',
      instagram: '[data-testid="connection-card-instagram"]',
      editor: '[data-testid="connection-card-video-editor"]',
    });

    cy.get('[data-testid="sidebar"] [data-testid="nav-item-meus-videos"]').click();
    cy.getByTestId("create-from-raw-button").click();
    cy.getByTestId("create-from-raw-dialog").should("be.visible");
    cy.getByTestId("raw-file-option-rawDrive01").click().should("have.attr", "aria-checked", "true");
    cy.getByTestId("variation-count-4").click().should("have.attr", "aria-pressed", "true");
    cy.getByTestId("editor-kit-setup").should("not.exist");
    cy.getByTestId("create-from-raw-dialog").should("not.contain.text", "Conecte sua conta Claude");
    cy.getByTestId("create-from-raw-briefing").type("Corta as pausas e coloca legenda grande. Tom animado.");
    capture("criar-de-bruto", {
      bruto: '[data-testid="raw-file-option-rawDrive01"]',
      variacoes: '[data-testid="variation-count-4"]',
      duracao: '[data-testid="editor-duration-60"]',
      roteiro: '[data-testid="create-from-raw-script-select"]',
      briefing: '[data-testid="create-from-raw-briefing"]',
      criar: '[data-testid="create-from-raw-submit"]',
      dialogo: '[data-testid="create-from-raw-dialog"]',
    });
  });
});
