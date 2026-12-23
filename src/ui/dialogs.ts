/** Accessible alternatives to the map: a plain link list and a shortcut help. */
import { LINKS } from "../content/links";

function createDialog(id: string, title: string, body: string): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  dialog.id = id;
  dialog.className = "dialog glass-panel";
  dialog.setAttribute("aria-labelledby", `${id}-title`);
  dialog.innerHTML = `
    <div class="dialog-head">
      <h2 class="dialog-title" id="${id}-title">${title}</h2>
      <button class="btn dialog-close" type="button">Close <span class="kbd">Esc</span></button>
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
    const items = LINKS.map((l) => {
      const external = !l.url.startsWith("mailto:");
      const attrs = external ? ` target="_blank" rel="noopener"` : "";
      const hint = external ? `<span class="sr-only"> (opens in a new tab)</span>` : "";
      return `<li><a class="link-row" href="${l.url}"${attrs}>
        <span class="link-name">${l.name}</span>
        <span class="link-url">${linkLabel(l.url)}</span>${hint}
      </a></li>`;
    }).join("");
    linkList = createDialog(
      "link-list",
      "Links",
      `<p class="dialog-text">All places on the map as a list.</p>
       <ul class="link-list">${items}</ul>`,
    );
  }
  linkList.showModal();
}

export function openHelp() {
  if (!help) {
    const rows: Array<[string, string]> = [
      ["Arrow keys", "Move the map"],
      ["+ / −", "Zoom in / out"],
      ["Tab", "Go to the next link on the map"],
      ["Enter", "Open the focused link"],
      ["L", "Show all links as a list"],
      ["R", "Recreate the map"],
      ["M", "Switch dark / light mode"],
      ["E", "Edit markers (desktop)"],
      ["?", "Show this help"],
    ];
    help = createDialog(
      "shortcut-help",
      "Keyboard shortcuts",
      `<dl class="shortcuts">${rows
        .map(([k, v]) => `<dt><span class="kbd">${k}</span></dt><dd>${v}</dd>`)
        .join("")}</dl>`,
    );
  }
  help.showModal();
}

export function isDialogOpen() {
  return document.querySelector("dialog[open]") !== null;
}
