/* Sign-in and sign-up frame: the form on the right, and on wide screens a
   photo panel on the left. The photo is self-hosted (no request to Unsplash)
   and credited on the panel itself. */

const PHOTO = {
  src: "/images/auth-workspace.webp",
  credit: "Vitaly Gariev",
  href: "https://unsplash.com/photos/W8FvUgCLO6U",
};

export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-bg lg:h-screen lg:overflow-hidden">
      <aside className="relative hidden w-[46%] max-w-[760px] overflow-hidden border-r border-border lg:block">
        <img
          src={PHOTO.src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[60%_center]"
          loading="eager"
          decoding="async"
        />
        {/* Darken towards the bottom so the text stays readable */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-bg via-bg/70 to-bg/10" />
        <div className="absolute inset-x-0 bottom-0 p-10 short:p-8 xl:p-12">
          <p className="text-[1.75rem] font-bold leading-tight text-text">
            <span aria-hidden>🔍 </span>
            Check before you click.
          </p>
          <ul className="mt-5 space-y-2.5 text-[0.9375rem] text-text-dim">
            <li>
              <span aria-hidden>✅ </span>A verdict with the reasons behind it
            </li>
            <li>
              <span aria-hidden>🗂️ </span>A private history of every link you check
            </li>
            <li>
              <span aria-hidden>🙈 </span>The link itself is never opened
            </li>
          </ul>
          <p className="mt-8 text-[0.75rem] text-text-faint">
            Photo:{" "}
            <a href={PHOTO.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-text-dim">
              {PHOTO.credit} on Unsplash
            </a>
          </p>
        </div>
      </aside>
      <div className="flex flex-1 flex-col items-center px-4 py-10 short:py-6 lg:overflow-y-auto">
        {/* my-auto centres the form when it fits and lets it scroll from the top when it does not */}
        <div className="my-auto flex w-full justify-center">{children}</div>
      </div>
    </div>
  );
}
