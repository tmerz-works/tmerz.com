import { getLanguage, t } from "../i18n";
import { isMobile } from "./device";
import { requireElement } from "./dom";

export interface CardActions {
  onRecreate: () => void;
  onToggleMode: () => void;
  onToggleEdit: () => void;
  onShowList: () => void;
  onShowHelp: () => void;
  onToggleLanguage: () => void;
}

/** The card markup in the current language. */
function cardHtml(): string {
  const other = getLanguage() === "de" ? "en" : "de";
  return `
  <div class="main-wrapper">
    <div class="card glass-panel" role="region" aria-label="${t("card.label")}">
      <div class="card-inner">
        <h1 class="name">Tobias Merz</h1>
        <div class="role">${t("card.role")}</div>
        <p class="tagline">${t("card.tagline")}</p>
        <ul class="chips" aria-label="${t("card.skills")}">
          <li class="chip">${t("skill.gis")}</li>
          <li class="chip">${t("skill.mapping")}</li>
          <li class="chip">${t("skill.ogc")}</li>
          <li class="chip">${t("skill.apps")}</li>
        </ul>
        <div class="divider"></div>
        <div class="cta">
          <button class="btn" id="btn-randomize" aria-keyshortcuts="R">
            <span>${t("card.recreate")}</span>
            <span class="kbd" aria-hidden="true">R</span>
          </button>
          <button class="btn" id="btn-edit-mode" aria-pressed="false" aria-keyshortcuts="E" style="display: none;">
            <span id="edit-mode-text">${t("card.edit")}</span>
            <span class="kbd" aria-hidden="true">E</span>
          </button>
          <button class="btn" id="mode-toggle" aria-keyshortcuts="M">
            <span id="mode-toggle-text">${t("card.toLight")}</span>
            <span class="kbd" aria-hidden="true">M</span>
          </button>
        </div>
        <div class="footer-note">
          <span class="footer-tip">${t("card.tip")}</span>
          <div class="footer-links">
            <button class="text-link" id="btn-list" type="button" aria-keyshortcuts="L">${t("card.list")}</button>
            <span class="desktop-only">· <button class="text-link" id="btn-help" type="button" aria-keyshortcuts="Shift+/">${t("card.help")} <span class="kbd" aria-hidden="true">?</span></button></span>
            · <button class="text-link" id="btn-lang" type="button" lang="${other}" aria-label="${t("card.otherLanguageLabel")}" aria-keyshortcuts="S">${t("card.otherLanguage")}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
`;
}

/** Creates the centred profile card that replaces the no-JS version. */
export function createMainCard(actions: CardActions): HTMLElement {
  const main = document.createElement("div");
  main.className = "marker main";
  main.style.left = "50%";
  main.style.top = "50%";
  main.innerHTML = cardHtml();

  main.querySelector("#btn-randomize")!.addEventListener("click", (e) => {
    e.preventDefault();
    actions.onRecreate();
  });
  main.querySelector("#mode-toggle")!.addEventListener("click", actions.onToggleMode);
  main.querySelector("#btn-list")!.addEventListener("click", actions.onShowList);
  main.querySelector("#btn-help")!.addEventListener("click", actions.onShowHelp);
  main.querySelector("#btn-lang")!.addEventListener("click", actions.onToggleLanguage);

  const btnEdit = requireElement("#btn-edit-mode", HTMLButtonElement, main);
  if (!isMobile) {
    btnEdit.style.display = "inline-flex";
    btnEdit.addEventListener("click", (e) => {
      e.preventDefault();
      actions.onToggleEdit();
    });
  }

  return main;
}
