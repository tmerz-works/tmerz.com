/**
 * In Vite, environment variables are accessed via import.meta.env.
 * Only variables prefixed with VITE_ are exposed to your client-side code.
 */
const POSTHOG_API_KEY = import.meta.env.VITE_POSTHOG_API_KEY;

/**
 * Loads PostHog in a separate chunk so it doesn't block the initial render.
 */
export async function initAnalytics(): Promise<void> {
  if (!POSTHOG_API_KEY) {
    // This will show up in dev if you haven't set up your .env file
    console.debug("VITE_POSTHOG_API_KEY is not defined");
    return;
  }

  const { default: posthog } = await import("posthog-js");
  posthog.init(POSTHOG_API_KEY, {
    api_host: "https://eu.i.posthog.com",
    defaults: "2025-11-30",
    cookieless_mode: "always",
  });
}

function startAnalytics(): void {
  initAnalytics().catch((err: unknown) => console.debug("Analytics failed to load", err));
}

function startWhenIdle(): void {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(startAnalytics, { timeout: 3000 });
  } else {
    setTimeout(startAnalytics, 1);
  }
}

/**
 * Starts analytics once the page has loaded and the browser is idle.
 */
export function scheduleAnalytics(): void {
  if (document.readyState === "complete") {
    startWhenIdle();
  } else {
    window.addEventListener("load", startWhenIdle, { once: true });
  }
}
