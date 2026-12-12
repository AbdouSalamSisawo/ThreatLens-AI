import { Link } from "react-router-dom";
import { Database, EyeOff, Globe, Scale, ShieldAlert, UserCheck } from "lucide-react";
import { Layout } from "../components/Layout";
import { Article, ArticleSection, TextList } from "../components/ui";

export function SecurityPrivacyPage() {
  return (
    <Layout>
      <Article
        title="Security and privacy"
        description="What ThreatLens does with the links you check and the data in your account. Each statement describes how the code behaves today."
      >
        <ArticleSection id="never-opened" title="The link is never opened" icon={EyeOff}>
          <p>
            ThreatLens analyses the <strong>text of the address only</strong>. There is no HTTP client anywhere in the
            scan code, so it cannot visit, fetch, resolve or render the link. Checking a link therefore cannot alert
            whoever sent it, and the service cannot be tricked into making requests on an attacker’s behalf.
          </p>
          <p>
            The same boundary limits what it can know: a URL-only check cannot see what a website actually serves.
          </p>
        </ArticleSection>

        <ArticleSection id="accounts" title="Your account and who can see your checks" icon={UserCheck}>
          <p>
            Sign-in is handled by Supabase Auth; ThreatLens never stores your password. Every request to the API carries
            a signed session token, and the server takes your identity only from that verified token.
          </p>
          <p>
            When history is kept in Supabase, each query runs with your own token and the database’s row-level security
            only returns rows that belong to you. Another user’s check is reported as “not found”, so its existence is
            not revealed.
          </p>
        </ArticleSection>

        <ArticleSection id="storage" title="What is stored, and how to delete it" icon={Database}>
          <p>The server operator chooses one of four history modes:</p>
          <TextList
            items={[
              <><strong>Supabase</strong>: checks are stored in Postgres, private to your account by row-level security.</>,
              <><strong>SQLite</strong>: checks are stored in a database file on the server, capped at the latest 500 per account.</>,
              <><strong>Memory</strong>: checks are kept only until the server restarts.</>,
              <><strong>Disabled</strong>: nothing is stored; checking works exactly the same.</>,
            ]}
          />
          <p>
            A stored check holds the link, the verdict, the score and the evidence shown to you. You can delete one
            check, or your whole history, from the <Link to="/app/history" className="link">History</Link> page at any
            time.
          </p>
        </ArticleSection>

        <ArticleSection id="third-parties" title="What leaves the service" icon={Globe}>
          <p>
            <strong>No submitted link is sent to any third party.</strong> The established-site check uses a list
            bundled with ThreatLens, so nothing is looked up online. No threat-intelligence service is connected and no
            generative-AI service runs during a check. Fonts are served by ThreatLens itself, not by a font CDN.
          </p>
        </ArticleSection>

        <ArticleSection id="limits" title="Limits you should know" icon={ShieldAlert}>
          <TextList
            items={[
              "The model makes mistakes in both directions; the evaluation page publishes how often.",
              "A “likely benign” verdict is not a safety certificate, and a suspicious one is not proof of intent.",
              "It learned from a public research corpus; current campaigns and real traffic differ from it.",
              "Attackers can change the wording of links, so the model needs retraining over time.",
              "Genuine login pages of large platforms can score as high risk, because phishing imitates them.",
            ]}
          />
        </ArticleSection>

        <ArticleSection id="responsible-use" title="Using ThreatLens responsibly" icon={Scale}>
          <TextList
            items={[
              "Treat the verdict as one piece of evidence, never as permission to trust a link.",
              "Reach important sites by typing the address yourself or using a bookmark.",
              "Report suspected phishing through your institution’s official channel (at AIU, the campus IT service desk).",
              "Never open a suspicious link to check it, including to test this tool.",
            ]}
          />
          <p className="rounded-[var(--radius-control)] bg-surface-2 p-4 text-[0.9375rem]">
            <strong>Data protection.</strong> ThreatLens is designed to minimise personal data, in line with the
            principles of Malaysia’s Personal Data Protection Act 2010. This is an engineering description, not legal
            advice or a compliance certification; anyone deploying it should make their own assessment.
          </p>
        </ArticleSection>
      </Article>
    </Layout>
  );
}
