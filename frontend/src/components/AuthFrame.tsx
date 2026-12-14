/* Sign-in and sign-up frame: the form on the right, and on wide screens a
   rounded photo panel on the left. The photo is self-hosted (no request to
   Unsplash) and credited on the panel itself. */

const PHOTO = {
  src: "/images/auth-workspace.webp",
  credit: "Vitaly Gariev",
  href: "https://unsplash.com/photos/W8FvUgCLO6U",
};

const POINTS = [
  { emoji: "✅", text: "A verdict with the reasons behind it" },
  { emoji: "🗂️", text: "A private history of every link you check" },
  { emoji: "🙈", text: "The link itself is never opened" },
];

export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="hero-sky flex min-h-screen lg:h-screen lg:overflow-hidden">
      <aside className="relative hidden w-[46%] max-w-[760px] p-4 lg:block">
        <div className="box relative h-full border border-white/10">
          <img
            src={PHOTO.src}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-[60%_center]"
            loading="eager"
            decoding="async"
          />
          {/* Darken towards the bottom so the text stays readable */}
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-bg via-bg/75 to-bg/5" />
          <span aria-hidden className="blob -bottom-24 -left-16 h-64 w-64 bg-glow/35" />
          <div className="absolute inset-x-0 bottom-0 p-10 short:p-8 xl:p-12">
            <p className="pill-label">ThreatLens AI</p>
            <p className="display-3 mt-5 text-text">Check before you click.</p>
            <ul className="rule-list mt-6 max-w-sm text-[0.9375rem] text-text-dim">
              {POINTS.map((p) => (
                <li key={p.text} className="flex items-center gap-3 py-3 short:py-2">
                  <span aria-hidden>{p.emoji}</span>
                  {p.text}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[0.75rem] text-text-faint">
              Photo:{" "}
              <a href={PHOTO.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-text-dim">
                {PHOTO.credit} on Unsplash
              </a>
            </p>
          </div>
        </div>
      </aside>
      <div className="flex flex-1 flex-col items-center px-4 py-10 short:py-6 lg:overflow-y-auto">
        {/* my-auto centres the form when it fits and lets it scroll from the top when it does not */}
        <div className="my-auto flex w-full justify-center">{children}</div>
      </div>
    </div>
  );
}
