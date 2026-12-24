/** Accessible alternatives to the map: a plain link list and a shortcut help. */
import { isExternal, PLACES } from "../content/places";
import { localized, t } from "../i18n";

function createDialog(id: string, title: string, body: string): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  dialog.id = id;
  dialog.className = "dialog glass-panel";
  dialog.setAttribute("aria-labelledby", `${id}-title`);
  dialog.innerHTML = `
    <div class="dialog-head">
      <h2 class="dialog-title" id="${id}-title">${title}</h2>
      <button class="btn dialog-close" type="button">${t("dialog.close")} <span class="kbd" aria-hidden="true">Esc</span></button>
    </div>
    ${body}`;

  dialog.querySelector(".dialog-close")!.addEventListener("click", () => dialog.close());
  // Clicking the backdrop (outside the dialog box) closes it.
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  document.body.appendChild(dialog);
  return dialog;
}

function linkLabel(url: string) {
  return url.replace(/^mailto:/, "").replace(/^https:\/\/(www\.)?/, "");
}

let linkList: HTMLDialogElement | null = null;
let help: HTMLDialogElement | null = null;

export function openLinkList() {
  if (!linkList) {
    const items = PLACES.map((p) => {
      const external = isExternal(p);
      const attrs = external ? ` target="_blank" rel="noopener"` : "";
      const hint = external ? `<span class="sr-only"> ${t("marker.newTab")}</span>` : "";
      return `<li><a class="link-row" href="${p.url}"${attrs}>
        <span class="link-name">${localized(p.title)}</span>
        <span class="link-url">${linkLabel(p.url)}</span>${hint}
      </a></li>`;
    }).join("");
    linkList = createDialog(
      "link-list",
      t("list.title"),
      `<p class="dialog-text">${t("list.intro")}</p>
       <ul class="link-list">${items}</ul>`,
    );
  }
  linkList.showModal();
}

export function openHelp() {
  if (!help) {
    const rows: Array<[string, string]> = [
      [t("help.arrows"), t("help.arrowsText")],
      ["+ / −", t("help.zoom")],
      ["Tab", t("help.tab")],
      ["Enter", t("help.enter")],
      ["L", t("help.list")],
      ["R", t("help.recreate")],
      ["M", t("help.mode")],
      ["S", t("help.language")],
      ["E", t("help.edit")],
      ["?", t("help.help")],
    ];
    help = createDialog(
      "shortcut-help",
      t("help.title"),
      `<dl class="shortcuts">${rows
        .map(([k, v]) => `<dt><span class="kbd">${k}</span></dt><dd>${v}</dd>`)
        .join("")}</dl>`,
    );
  }
  help.showModal();
}

/** Drops the built dialogs so they are rebuilt in the new language. */
export function resetDialogs() {
  linkList?.remove();
  help?.remove();
  linkList = null;
  help = null;
}

export function isDialogOpen() {
  return document.querySelector("dialog[open]") !== null;
}
