import Link from 'next/link'

export default function NotFound() {
  return (
    <section
      className="grid-bg fixed inset-0 overflow-auto px-pad pt-[110px] pb-[90px] text-black"
      aria-labelledby="not-found-heading"
    >
      <h1 id="not-found-heading" className="mb-6 max-w-[8ch] text-[clamp(76px,13.4vw,226px)]">
        Page not found
      </h1>
      <p className="max-w-[34em]">
        That address does not match anything here. It may have been renamed or taken down.
      </p>
      <p className="max-w-[34em]">
        <Link
          className="mt-[34px] ml-3.5 inline-block -skew-x-(--angle-slant) bg-black text-white no-underline transition-[background-color] duration-180 ease-out-expo hover:bg-accent"
          href="/"
        >
          <span className="flex skew-x-(--angle-slant) flex-wrap items-center gap-x-7 gap-y-1 px-8 py-4.5 text-[clamp(18px,1.9vw,29px)] font-semibold">
            Back to the home page
          </span>
        </Link>
      </p>
    </section>
  )
}
