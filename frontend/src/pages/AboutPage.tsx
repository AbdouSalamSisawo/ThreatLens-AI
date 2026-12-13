import { Link } from "react-router-dom";
import { Compass, FlaskConical, Layers, Target, Users } from "lucide-react";
import { Layout } from "../components/Layout";
import { Article, ArticleSection, TextList } from "../components/ui";

export function AboutPage() {
  return (
    <Layout>
      <Article
        title="About ThreatLens AI"
        description="A research project from the School of Computing & Informatics at Albukhary International University, built to help people judge a link before they trust it."
      >
        <ArticleSection id="problem" title="The problem" icon={Target}>
          <p>
            Phishing messages lead people to fraudulent sites through links that look trustworthy: a bursary notice, a
            “blocked account”, a scholarship portal. Students and staff are frequent targets. Most people have no
            practical way to inspect a link before clicking, and the tools that exist tend to give a bare verdict with no
            reasoning, or send the link to someone else’s service.
          </p>
        </ArticleSection>

        <ArticleSection id="approach" title="Our approach" icon={Compass}>
          <p>
            ThreatLens pairs a machine-learning model that reads only the structure of a link with an explanation that
            shows exactly which signals shaped its score. Explainability is a requirement, not an extra: only models whose
            every prediction can be explained exactly were eligible for deployment, and the advice in each result follows
            the evidence, not just the verdict.
          </p>
          <p>
            The aim is twofold: better decisions about individual links, and sharper instincts about what phishing looks
            like.
          </p>
        </ArticleSection>

        <ArticleSection id="audience" title="Who it is for" icon={Users}>
          <TextList
            items={[
              "Students checking links from email and chat.",
              "Lecturers and staff handling administrative mail.",
              "Anyone who wants to understand a warning, not just receive one.",
              "Campus IT and security-awareness teams running training.",
            ]}
          />
        </ArticleSection>

        <ArticleSection id="research" title="Research basis" icon={FlaskConical}>
          <p>
            The model, its evaluation and its limitations are documented in a reproducible research notebook in the
            separate Phishing-url-detection-ML project. That includes domain-disjoint testing, confidence intervals and
            robustness checks. The headline results are on the <Link to="/model-performance" className="link">evaluation page</Link>,
            and the method on <Link to="/how-it-works" className="link">How a check works</Link>.
          </p>
        </ArticleSection>

        <ArticleSection id="status" title="Current limits and next steps" icon={Layers}>
          <TextList
            items={[
              "URL-only by design: page content and behaviour are out of scope.",
              "No live threat-intelligence service is connected. An offline list of established sites corrects the model on genuine sign-in pages, and the result always shows the model’s own score.",
              "The model was retrained with real sign-in pages, which cut false alarms on smaller sites’ login pages from about 84% to about 20%. About one in five is still flagged, and the model now misses slightly more phishing that imitates sign-in pages.",
              "Rate limiting is per server process, which suits a single-instance deployment.",
              "Next: brand-similarity signals for look-alike domains, recent phishing data to keep up with new campaigns, and optional live reputation lookups with a clear data-flow disclosure.",
            ]}
          />
        </ArticleSection>

        <p className="border-t border-border pt-6 text-[0.875rem] text-text-faint">
          Developed by a student team at Albukhary International University for the MMC Upstart 2026 Catalyst competition.
          This is an educational and research project; no endorsement, certification or partnership by the university or
          MMC is implied.
        </p>
      </Article>
    </Layout>
  );
}
