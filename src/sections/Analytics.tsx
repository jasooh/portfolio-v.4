import { isFixtureBuild } from '@/lib/fixture'

/**
 * Visitor counts: Vercel Web Analytics with Vercel's plain script (no package, no cookies, no banner).
 * Vercel serves the script on the deployment once Web Analytics is turned on in the project settings.
 */
export const ANALYTICS_SRC = '/_vercel/insights/script.js'
/** Vercel's documented queue: calls made before the script arrives wait in window.vaq. */
export const VA_STUB = 'window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };'

// After the stub: drop page views of the test-only /__* pages (in production they are only 404s)
// and of the Studio (it has its own layout, so this is a second lock). Then, once the page has
// loaded, add Vercel's script, so it is never part of the first load. A plain inline <script> and
// not next/script: importing next/script puts its runtime (1.4 KB gzip) in the layout's chunk on
// every build, even where nothing is rendered, and a <Script src> also makes React preload the file.
const ANALYTICS_CODE = `${VA_STUB}
window.va('beforeSend', function (e) { var p = new URL(e.url).pathname; return /^\\/(__|%5F%5F|studio(\\/|$))/i.test(p) ? null : e; });
(function () { function add() { var s = document.createElement('script'); s.defer = true; s.src = '${ANALYTICS_SRC}'; document.head.appendChild(s); }
if (document.readyState === 'complete') add(); else window.addEventListener('load', add, { once: true }); })();`

/** True only on the production deployment of the real site. */
const analyticsOn = () => process.env.VERCEL_ENV === 'production' && !isFixtureBuild()

/** Mounted once in the site layout (never in /studio's). Renders nothing on previews, locally and in fixture builds. */
export function Analytics() {
  if (!analyticsOn()) return null
  return <script id="vercel-analytics" dangerouslySetInnerHTML={{ __html: ANALYTICS_CODE }} />
}
