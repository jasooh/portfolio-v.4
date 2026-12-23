/**
 * True when the site reads the made-up content in tests/fixtures (the browser tests' builds). Content
 * loading uses it, and the test-only pages (/__panels, /__triggers) answer 404 unless it is true.
 * Read per call, so a page that is rendered per request sees the running server's setting.
 */
export const isFixtureBuild = (source: string | undefined = process.env.CONTENT_SOURCE) => source === 'fixture'
