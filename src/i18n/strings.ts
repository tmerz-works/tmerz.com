/**
 * All texts of the page in English and German. The German dictionary is
 * typed against the English one, so a missing key fails the typecheck;
 * strings.test.ts checks the same at runtime.
 */
const en = {
  "meta.title": "Tobias Merz — Senior Developer & GIS / Geodata Expert / Web Mapping Expert",
  "meta.description": "Tobias Merz — Senior Developer & GIS / Geodata / Web Mapping Expert.",

  "card.label": "Profile",
  "card.role": "Senior Developer • GIS / Geodata • Web Mapping",
  "card.tagline":
    "Building fast, reliable web apps and mapping experiences — from geospatial analysis to interactive cartography.",
  "card.skills": "Skills",
  "skill.gis": "<strong>GIS</strong> &amp; Spatial Analysis",
  "skill.mapping": "<strong>Web Mapping</strong> (Vector/Tile)",
  "skill.ogc": "<strong>OGC APIs</strong> &amp; Data Engineering",
  "skill.apps": "<strong>Web Apps</strong> (Fullstack/UX/UI)",
  "card.recreate": "Recreate map",
  "card.edit": "Edit Markers",
  "card.editDone": "Done Editing",
  "card.toLight": "Light Mode",
  "card.toDark": "Dark Mode",
  "card.tip":
    "Tip: Move and zoom around the map to explore different areas and find hidden treasures.",
  "card.list": "Show all links as a list",
  "card.help": "Keyboard shortcuts",
  /** The switch names the language it switches to, in that language. */
  "card.otherLanguage": "Deutsch",
  "card.otherLanguageLabel": "Diese Seite auf Deutsch anzeigen",

  "legend.title": "Legend",
  "legend.street": "Street",
  "legend.building": "Building",
  "legend.park": "Park",
  "legend.river": "River",
  "footer.rights": "Tobias Merz. All rights reserved.",

  "marker.newTab": "(opens in a new tab)",

  "dialog.close": "Close",
  "list.title": "Links",
  "list.intro": "All places on the map as a list.",
  "help.title": "Keyboard shortcuts",
  "help.arrows": "Arrow keys",
  "help.arrowsText": "Move the map",
  "help.zoom": "Zoom in / out",
  "help.tab": "Go to the next link on the map",
  "help.enter": "Open the focused link",
  "help.list": "Show all links as a list",
  "help.recreate": "Recreate the map",
  "help.mode": "Switch dark / light mode",
  "help.edit": "Edit markers (desktop)",
  "help.language": "Switch language (Deutsch / English)",
  "help.help": "Show this help",
} as const;

export type StringKey = keyof typeof en;
export type Lang = "en" | "de";

const de: Record<StringKey, string> = {
  "meta.title": "Tobias Merz — Senior Developer & Experte für GIS / Geodaten / Web Mapping",
  "meta.description": "Tobias Merz — Senior Developer & Experte für GIS, Geodaten und Web Mapping.",

  "card.label": "Profil",
  "card.role": "Senior Developer • GIS / Geodaten • Web Mapping",
  "card.tagline":
    "Ich entwickle schnelle, zuverlässige Web-Apps und Kartenanwendungen — von der Geodatenanalyse bis zur interaktiven Kartografie.",
  "card.skills": "Fähigkeiten",
  "skill.gis": "<strong>GIS</strong> &amp; räumliche Analyse",
  "skill.mapping": "<strong>Web Mapping</strong> (Vektor/Kacheln)",
  "skill.ogc": "<strong>OGC-APIs</strong> &amp; Data Engineering",
  "skill.apps": "<strong>Web-Apps</strong> (Fullstack/UX/UI)",
  "card.recreate": "Neue Karte",
  "card.edit": "Marker bearbeiten",
  "card.editDone": "Fertig",
  "card.toLight": "Heller Modus",
  "card.toDark": "Dunkler Modus",
  "card.tip":
    "Tipp: Verschiebe und zoome die Karte, um andere Viertel zu erkunden und Verstecktes zu finden.",
  "card.list": "Alle Links als Liste zeigen",
  "card.help": "Tastenkürzel",
  "card.otherLanguage": "English",
  "card.otherLanguageLabel": "Show this page in English",

  "legend.title": "Legende",
  "legend.street": "Straße",
  "legend.building": "Gebäude",
  "legend.park": "Park",
  "legend.river": "Fluss",
  "footer.rights": "Tobias Merz. Alle Rechte vorbehalten.",

  "marker.newTab": "(öffnet in neuem Tab)",

  "dialog.close": "Schließen",
  "list.title": "Links",
  "list.intro": "Alle Orte der Karte als Liste.",
  "help.title": "Tastenkürzel",
  "help.arrows": "Pfeiltasten",
  "help.arrowsText": "Karte verschieben",
  "help.zoom": "Hinein- / herauszoomen",
  "help.tab": "Zum nächsten Link auf der Karte",
  "help.enter": "Ausgewählten Link öffnen",
  "help.list": "Alle Links als Liste zeigen",
  "help.recreate": "Karte neu erzeugen",
  "help.mode": "Dunkel / hell umschalten",
  "help.edit": "Marker bearbeiten (Desktop)",
  "help.language": "Sprache wechseln (Deutsch / English)",
  "help.help": "Diese Hilfe zeigen",
};

export const STRINGS: Record<Lang, Record<StringKey, string>> = { en, de };

/** True if `key` names a text (e.g. a data-i18n value from the HTML). */
export function isStringKey(key: string): key is StringKey {
  return Object.hasOwn(en, key);
}
