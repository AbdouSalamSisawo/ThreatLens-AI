import { Link } from "react-router-dom";
import { Check, Minus } from "lucide-react";
import { Layout } from "../components/Layout";
import { Article, ArticleSection, TextList } from "../components/ui";

/* The real pipeline, in order. Each step maps to implemented code. */
const STEPS = [
  {
    title: "Your link is checked for basic problems",
    body: "The server re-checks everything the browser checked: that it is text, at most 2,048 characters, an http or https link (or a bare domain), with no control characters. What the browser sends is never trusted on its own.",
  },
  {
    title: "It is split into its parts, not visited",
    body: "The address is divided into scheme, host, port, path and query. If you gave a bare domain, ThreatLens records that no scheme was given instead of inventing one. The website itself is never contacted.",
  },
  {
    title: "It is written in a canonical form",
    body: "Edits that never change where a link leads are undone first: the host is lower-cased, one leading “www.” is removed and an empty path is written as “/”. Without this step, adding “www.” to a phishing link flipped about a quarter of verdicts in testing.",
  },
  {
    title: "57 signals are measured",
    body: "Lengths, counts of dots, hyphens and digits, IP-address hosts, shorteners, high-abuse domain endings, brand names in the wrong place, domain endings hidden in subdomains, random-looking domain names, word statistics and more. The same code measures links during training and in the live app.",
  },
  {
    title: "A trained model scores the link",
    body: "A gradient-boosted tree model, chosen from eight learners, turns the 57 signals into an estimated probability of phishing. The model is loaded once from trusted files; if they are missing or built for different signals, ThreatLens says so instead of guessing.",
  },
  {
    title: "The score is explained exactly",
    body: "Each signal’s contribution is traced through every tree the link passes through. The contributions plus the model’s starting point add up to the score exactly, and the app shows separately which signals pushed towards phishing and which towards benign.",
  },
  {
    title: "You get a verdict and next steps",
    body: "Below 50 is likely benign, 50 to 79 suspicious, 80 and above high risk; scores between 35 and 65 are also marked uncertain. The advice follows the verdict and the evidence, and never suggests opening the link.",
  },
  {
    title: "The domain is checked against a list of established sites",
    body: "The model was trained with very few genuine sign-in pages, so it tends to flag the real login pages of large services. If the link’s real domain is one of about 9,700 long-established sites, and the link is not on a shared-hosting platform or carrying another site’s address, a suspicious or high-risk verdict is lowered to likely benign. The result says so and still shows the model’s own score. The list is bundled with ThreatLens; nothing is looked up online.",
  },
];

const SCOPE: { item: string; provided: boolean; note: string }[] = [
  { item: "A machine-learning estimate", provided: true, note: "How closely the link resembles known phishing. It can be wrong in both directions." },
  { item: "Observed characteristics", provided: true, note: "Plain statements about what is in the address, such as an IP-address host." },
  { item: "An established-site check", provided: true, note: "An offline list of long-established domains (from the Majestic Million). Being listed is context, not proof a page is safe." },
  { item: "Live threat-intelligence lookups", provided: false, note: "No blocklist service is connected, so newly reported phishing sites are not recognised by name." },
  { item: "A verdict on the website itself", provided: false, note: "The page is never visited, so its content and behaviour are unknown." },
];

export function HowItWorksPage() {
  return (
    <Layout>
      <Article
        title="How a check works"
        description="What happens between pasting a link and reading its verdict, step by step. Every step describes code that runs today."
      >
        <ArticleSection id="steps" title="Seven steps, in order">
          <ol className="space-y-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[2.25rem_1fr] gap-x-4">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-[0.9375rem] font-bold text-white"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-lg font-bold text-text">
                    <span className="sr-only">Step {i + 1}: </span>
                    {s.title}
                  </h3>
                  <p className="mt-1">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </ArticleSection>

        <ArticleSection id="scope" title="What ThreatLens does and does not tell you">
          <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
            {SCOPE.map((s) => (
              <li key={s.item} className="flex gap-3 p-4">
                {s.provided ? (
                  <Check size={20} className="mt-0.5 shrink-0 text-ok" aria-hidden />
                ) : (
                  <Minus size={20} className="mt-0.5 shrink-0 text-text-faint" aria-hidden />
                )}
                <div className="text-[0.9375rem]">
                  <p className="font-bold text-text">
                    {s.item}
                    <span className="ml-2 font-normal text-text-faint">{s.provided ? "Provided" : "Not provided"}</span>
                  </p>
                  <p className="mt-0.5 text-text-dim">{s.note}</p>
                </div>
              </li>
            ))}
          </ul>
        </ArticleSection>

        <ArticleSection id="training" title="How the model was built">
          <TextList
            items={[
              <>
                <strong>Data.</strong> A public research corpus of 11,203 de-duplicated links (5,488 phishing, 5,715
                legitimate, CC-BY-4.0).
              </>,
              <>
                <strong>Fair testing.</strong> One fifth of the links were held back for a single final test, with no
                website in common with the training links, because a scanner mostly meets sites it has never seen.
              </>,
              <>
                <strong>Choosing the model.</strong> Eight learners and two simple baselines were compared and the
                strongest were tuned. Only models whose every score can be explained exactly were eligible.
              </>,
              <>
                <strong>Reading the metrics.</strong> Recall says how much phishing is caught; precision says how many
                warnings were right. Both kinds of error are published.
              </>,
            ]}
          />
          <p>
            <Link to="/model-performance" className="link">See the evaluation</Link>
          </p>
        </ArticleSection>

        <details className="group rounded-[var(--radius-card)] border border-border bg-surface">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 font-bold text-text">
            Technical detail for engineers and reviewers
            <span className="text-[0.875rem] font-semibold text-accent group-open:hidden">Show</span>
            <span className="hidden text-[0.875rem] font-semibold text-accent group-open:inline">Hide</span>
          </summary>
          <div className="space-y-3 border-t border-border px-5 py-5 text-[0.9375rem] text-text-dim">
            <p>
              <strong className="text-text">Stack.</strong> React 19, TypeScript, Vite and Tailwind CSS; Python FastAPI
              and Pydantic; scikit-learn; Supabase Auth and Postgres with row-level security, or SQLite for local use.
            </p>
            <p>
              <strong className="text-text">Train/serve parity.</strong> Feature schema 2.0.0 is recorded with the model;
              the API refuses to serve a model built for a different schema.
            </p>
            <p>
              <strong className="text-text">Explanation maths.</strong> For gradient-boosted trees, each node carries the
              sample-weighted mean of the leaves below it. Along a link’s path, each change in that value is credited to
              the split’s feature, so baseline plus contributions equals the raw score, and its sigmoid equals the
              predicted probability.
            </p>
            <p>
              <strong className="text-text">Safety.</strong> There is no HTTP client in the scan path; requests are
              size- and rate-limited; links are shown as text and the app never navigates to them.
            </p>
          </div>
        </details>
      </Article>
    </Layout>
  );
}
