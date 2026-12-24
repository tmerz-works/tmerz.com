/**
 * Everything shown as a place on the map. A new entry needs only a record
 * here: markers, the link list and the no-map fallbacks read from this list.
 *
 * Texts are either one string for both languages or { en, de }.
 */
import type { Localized } from "../i18n";
import type { IconName } from "./icons";

/**
 * social: a profile or contact link. project: something built. station: a
 * step in the CV. post: an article or talk.
 */
export type PlaceKind = "social" | "project" | "station" | "post";

export interface Place {
  /** Stable id, unique in the list. */
  id: string;
  kind: PlaceKind;
  title: Localized;
  /** Where the marker leads: a web page or a mailto: link. */
  url: string;
  /** Marker icon; defaults to the icon of the kind. */
  icon?: IconName;
  /** Time span, e.g. "2019–2023" (projects and stations). */
  period?: Localized;
  /** One or two sentences about the place. */
  text?: Localized;
}

/** Icon used when a place names none. */
export const KIND_ICONS: Record<PlaceKind, IconName> = {
  social: "mail",
  project: "project",
  station: "station",
  post: "post",
};

export function iconOf(place: Place): IconName {
  return place.icon ?? KIND_ICONS[place.kind];
}

/** True for links that open another site (in a new tab). */
export function isExternal(place: Place): boolean {
  return !place.url.startsWith("mailto:");
}

export const PLACES: Place[] = [
  {
    id: "email",
    kind: "social",
    title: { en: "Email", de: "E-Mail" },
    icon: "mail",
    url: "mailto:info@tmerz.com",
  },
  {
    id: "github",
    kind: "social",
    title: "GitHub",
    icon: "github",
    url: "https://github.com/tobi238",
  },
  {
    id: "linkedin",
    kind: "social",
    title: "LinkedIn",
    icon: "linkedin",
    url: "https://www.linkedin.com/in/tobiasmerz",
  },
  {
    id: "xing",
    kind: "social",
    title: "Xing",
    icon: "xing",
    url: "https://www.xing.com/profile/Tobias_Merz14/cv",
  },
];
