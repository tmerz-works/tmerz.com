import { isMobile } from "./device";

export interface CardActions {
  onRecreate: () => void;
  onToggleMode: () => void;
  onToggleEdit: () => void;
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
        <div class="chips" aria-label="Skills">
          <span class="chip"><strong>GIS</strong> &amp; Spatial Analysis</span>
          <span class="chip"><strong>Web Mapping</strong> (Vector/Tile)</span>
          <span class="chip"><strong>OGC APIs</strong> &amp; Data Engineering</span>
          <span class="chip"><strong>Web Apps</strong> (Fullstack/UX/UI)</span>
        </div>
        <div class="divider"></div>
        <div class="cta">
          <button class="btn" id="btn-randomize">
            <span>Recreate map</span>
            <span class="kbd">R</span>
          </button>
          <button class="btn" id="btn-edit-mode" aria-label="Toggle marker edit mode" style="display: none;">
            <span id="edit-mode-text">Edit Markers</span>
            <span class="kbd">E</span>
          </button>
          <button class="btn" id="mode-toggle" aria-label="Toggle dark/light mode">
            <span id="mode-toggle-text">Light Mode</span>
            <span class="kbd">M</span>
          </button>
        </div>
        <div class="footer-note">
          Tip: Move and zoom around the map to explore different areas and find hidden treasures.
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
