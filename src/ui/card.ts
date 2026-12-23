import { isMobile } from "./device";

export interface CardActions {
  onRecreate: () => void;
  onToggleMode: () => void;
  onToggleEdit: () => void;
  onShowList: () => void;
  onShowHelp: () => void;
}

const CARD_HTML = `
  <div class="main-wrapper">
    <div class="card glass-panel" role="region" aria-label="Profile">
      <div class="card-inner">
        <h1 class="name">Tobias Merz</h1>
        <div class="role">Senior Developer • GIS / Geodata • Web Mapping</div>
        <p class="tagline">
          Building fast, reliable web apps and mapping experiences —
          from geospatial analysis to interactive cartography.
        </p>
        <ul class="chips" aria-label="Skills">
          <li class="chip"><strong>GIS</strong> &amp; Spatial Analysis</li>
          <li class="chip"><strong>Web Mapping</strong> (Vector/Tile)</li>
          <li class="chip"><strong>OGC APIs</strong> &amp; Data Engineering</li>
          <li class="chip"><strong>Web Apps</strong> (Fullstack/UX/UI)</li>
        </ul>
        <div class="divider"></div>
        <div class="cta">
          <button class="btn" id="btn-randomize" aria-keyshortcuts="R">
            <span>Recreate map</span>
            <span class="kbd" aria-hidden="true">R</span>
          </button>
          <button class="btn" id="btn-edit-mode" aria-pressed="false" aria-keyshortcuts="E" style="display: none;">
            <span id="edit-mode-text">Edit Markers</span>
            <span class="kbd" aria-hidden="true">E</span>
          </button>
          <button class="btn" id="mode-toggle" aria-keyshortcuts="M">
            <span id="mode-toggle-text">Light Mode</span>
            <span class="kbd" aria-hidden="true">M</span>
          </button>
        </div>
        <div class="footer-note">
          Tip: Move and zoom around the map to explore different areas and find hidden treasures.
          <div class="footer-links">
            <button class="text-link" id="btn-list" type="button" aria-keyshortcuts="L">Show all links as a list</button>
            <span class="desktop-only">· <button class="text-link" id="btn-help" type="button" aria-keyshortcuts="Shift+/">Keyboard shortcuts <span class="kbd" aria-hidden="true">?</span></button></span>
          </div>
        </div>
      </div>
    </div>
  </div>
`;

/** Creates the centred profile card that replaces the no-JS version. */
export function createMainCard(actions: CardActions): HTMLElement {
  const main = document.createElement("div");
  main.className = "marker main";
  main.style.left = "50%";
  main.style.top = "50%";
  main.innerHTML = CARD_HTML;

  main.querySelector("#btn-randomize")!.addEventListener("click", (e) => {
    e.preventDefault();
    actions.onRecreate();
  });
  main.querySelector("#mode-toggle")!.addEventListener("click", actions.onToggleMode);
  main.querySelector("#btn-list")!.addEventListener("click", actions.onShowList);
  main.querySelector("#btn-help")!.addEventListener("click", actions.onShowHelp);

  const btnEdit = main.querySelector("#btn-edit-mode") as HTMLButtonElement;
  if (!isMobile) {
    btnEdit.style.display = "inline-flex";
    btnEdit.addEventListener("click", (e) => {
      e.preventDefault();
      actions.onToggleEdit();
    });
  }

  return main;
}
