import { inject, pageview } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';

interface SpeedInsightsHandle {
  setRoute: (route: string | null) => void;
}

let booted = false;
let speedInsightsHandle: SpeedInsightsHandle | null = null;
let analyticsScript: HTMLScriptElement | null = null;
let speedInsightsScript: HTMLScriptElement | null = null;
let lastTrackedPath = '';
let lastTrackedRoute = '';

const LOCAL_HOST_RE =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/i;

function shouldEnableTelemetry(): boolean {
  if (typeof window === 'undefined') return false;
  if (import.meta.env.DEV) return false;
  if (LOCAL_HOST_RE.test(window.location.hostname)) return false;
  const params = new URLSearchParams(window.location.search);
  if (params.has('og') || params.has('pdf')) return false;
  return true;
}

export function normalizeTelemetryRoute(pathname: string): string {
  const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  if (/^\/projects\/[^/]+$/.test(clean)) return '/projects/[slug]';
  if (/^\/writing\/[^/]+$/.test(clean)) return '/writing/[slug]';
  return clean || '/';
}

function keepScriptsAttached(): void {
  if (analyticsScript && !analyticsScript.isConnected) {
    document.head.appendChild(analyticsScript);
  }
  if (speedInsightsScript && !speedInsightsScript.isConnected) {
    document.head.appendChild(speedInsightsScript);
  }
}

export function bootVercelTelemetry(): void {
  if (!shouldEnableTelemetry()) return;

  const pathname = window.location.pathname || '/';
  const route = normalizeTelemetryRoute(pathname);

  if (!booted) {
    booted = true;
    inject({
      mode: 'auto',
      framework: 'astro',
      disableAutoTrack: true,
    });
    speedInsightsHandle = injectSpeedInsights({
      route,
      framework: 'astro',
    });
    analyticsScript = document.head.querySelector<HTMLScriptElement>(
      'script[src*="/_vercel/insights/"]'
    );
    speedInsightsScript = document.head.querySelector<HTMLScriptElement>(
      'script[src*="/_vercel/speed-insights/"]'
    );
    lastTrackedRoute = route;
    // Astro ClientRouter removes head scripts not present in incoming HTML;
    // re-attach the already-executed script elements so Speed Insights route
    // attributes stay on connected DOM nodes across client navigations.
    document.addEventListener('astro:after-swap', keepScriptsAttached);
  }

  trackVercelRoute(pathname);
}

export function trackVercelRoute(pathname: string): void {
  if (!booted) return;
  keepScriptsAttached();
  const cleanPath = pathname || '/';
  if (cleanPath === lastTrackedPath) return;
  lastTrackedPath = cleanPath;

  const route = normalizeTelemetryRoute(cleanPath);
  pageview({ route, path: cleanPath });
  if (route !== lastTrackedRoute) {
    lastTrackedRoute = route;
    speedInsightsHandle?.setRoute(route);
  }
}
