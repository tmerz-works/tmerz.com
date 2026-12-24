/** SVG icons for the map markers. */
export const ICONS = {
  mail: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="4" width="20" height="16" rx="2" ry="2"/><path d="M2 6l10 7 10-7" fill="none"/></svg>`,
  github: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C6.48 2 2 6.48 2 12c0 4.42 2.87 8.17 6.84 9.49.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1.01.07 1.54 1.04 1.54 1.04.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.92 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02.8-.22 1.65-.33 2.5-.33s1.7.11 2.5.33c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.82-2.34 4.66-4.57 4.9.36.31.68.93.68 1.88v2.79c0 .27.18.58.69.48C19.14 20.16 22 16.42 22 12c0-5.52-4.48-10-10-10z" fill="none"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M8 18H5V8h3v10zm-1.5-11.1a1.74 1.74 0 1 1 0-3.48 1.74 1.74 0 0 1 0 3.48zM18 18h-3v-5.5c0-1.5-1-2.5-2-2.5-1.5 0-2.5 1-2.5 2.5V18h-3V8h2.8v1.3c.4-.6 1.5-1.3 3-1.3 2.5 0 4.7 1.5 4.7 5v5z"
                fill="none"
                stroke="currentColor"
                stroke-width="1.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>`,
  xing: `<svg
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
            >
              <!-- left chevron -->
              <path
                d="M6.2 7.2h3.3l2.1 3.6-2.6 6H5.7l2.7-6.2-2.2-3.4z"
                stroke="currentColor"
                stroke-width="1.2"
                stroke-linejoin="round"
              />
              <!-- right 'X' -->
              <path
                d="M14.2 4.2h4.1l-4.6 8.1 5.4 9.5H15l-5.4-9.5 4.6-8.1z"
                stroke="currentColor"
                stroke-width="1.2"
                stroke-linejoin="round"
              />
            </svg>`,
  // Icons for content places (projects, CV stations, posts)
  project: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
              <path d="M8.5 7L3.5 12L8.5 17M15.5 7L20.5 12L15.5 17M13.5 5L10.5 19" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,
  station: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
              <rect x="3.5" y="7.5" width="17" height="12" rx="2" stroke="currentColor" stroke-width="1.2"/>
              <path d="M9 7.5V5.5C9 4.95 9.45 4.5 10 4.5H14C14.55 4.5 15 4.95 15 5.5V7.5M3.5 12.5H20.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
            </svg>`,
  post: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
              <path d="M6.5 3.5H14L18.5 8V20.5H6.5V3.5Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
              <path d="M14 3.5V8H18.5M9 12.5H16M9 15.5H16M9 18H13" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
            </svg>`,
};

export type IconName = keyof typeof ICONS;
