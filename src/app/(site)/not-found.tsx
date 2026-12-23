import Link from 'next/link'

export default function NotFound() {
  return (
    <section className="not-found" aria-labelledby="not-found-heading">
      <h1 id="not-found-heading">Page not found</h1>
      <p>That address does not match anything here. It may have been renamed or taken down.</p>
      <p>
        <Link href="/">Back to the home page</Link>
      </p>
    </section>
  )
}
