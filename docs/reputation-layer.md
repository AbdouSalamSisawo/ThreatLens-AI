# Established-site check

ThreatLens's model reads only the text of a link. This page explains why that made it flag genuine sign-in pages, what was added to correct it, how the correction was measured, and what is still to do.

## The problem

Model v3.0.0 flagged the real sign-in pages of large services as phishing, for example:

| Link | Model's phishing probability |
|---|---|
| `https://accounts.google.com/signin/v2/identifier?...` | 0.995 |
| `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?...` | 0.990 |
| `https://secure.chase.com/web/auth/dashboard` | 0.987 |
| `https://www.facebook.com/login.php` | 0.978 |
| `https://www.paypal.com/signin` | 0.733 |

Of 50 real legitimate links (sign-in, account, documentation and news pages of well-known services), the model flagged **23 (46%)** at 0.5 or above, and 16 at 0.8 or above. Ordinary content pages mostly scored low; sign-in and account pages did not.

The study's out-of-source false-positive rate (1.4% on the Majestic top 1,000) did not show this, because those probes were bare domains with no path.

## Why it happens

The legitimate half of the training data is mostly crawled homepages and content pages. Sign-in vocabulary (login, signin, account, verify, secure, auth, password) appears in:

| Class | URLs with sign-in vocabulary |
|---|---|
| Legitimate | 0.8% |
| Phishing | 22.5% |

So the model learned that sign-in words mean phishing. Inside the dataset that is a real pattern; on the web it is not, because every legitimate service has a sign-in page. A model that reads only the address cannot tell `accounts.google.com/signin` from a phishing page unless it knows which domains are established.

## The correction

The backend's reputation hook (`backend/app/services/reputation_service.py`) now has an `established_domains` provider, which is on by default (`REPUTATION_PROVIDERS=established_domains`). It works offline; nothing is looked up on the network.

**The list.** `backend/app/resources/established_domains.txt` holds 9,746 domains: the top 10,000 of the [Majestic Million](https://majestic.com/reports/majestic-million) (Majestic-12 Ltd, CC BY 3.0), ranked by the number of distinct subnets linking to them. Removed from it:

- public suffixes where anyone can register a name (`co.uk`, `uk.com`, `eu.org`, `or.kr`, `my.id` …)
- shared hosting, site builders, file and form sharing (`sites.google.com`, `docs.google.com`, `github.io`, `blogspot.*`, `codesandbox.io`, `dropbox.com` …)
- link shorteners and email click-trackers (`bit.ly`, `t.co`, `list-manage.com`, Outlook Safe Links …)

These rules live in `backend/app/services/domain_lists.py`. Rebuild the list with `python scripts/build_established_domains.py <majestic_million.csv>` from `backend/`.

**Matching.** A link qualifies only when its host is a listed domain itself (with or without `www.`) or one account-style subdomain of it (`login.`, `accounts.`, `secure.`, `signin.` …). Arbitrary subdomains never qualify, because on many platforms users choose their own. A link that carries the address of an unlisted site in its path or query (an open-redirect pattern such as `google.com/url?q=https://evil.example`) does not qualify either.

**Effect on the result.** When a qualifying link was rated suspicious or high risk by the model, the verdict becomes likely benign, and the response carries:

- `verdict_adjustment.model_classification`: the band the model alone produced
- `verdict_adjustment.reason`: a plain-language reason naming the domain

The model's probability, risk score, binary prediction and explanation are returned unchanged, and the app shows them labelled as the model's own. Results on shared hosting or carrying another site's address show that context next to the verdict, which stays the model's.

## Measured effect

| Data | Result |
|---|---|
| 50 real legitimate links (above) | Flagged: 23 without the check, **4** with it |
| Study dataset, 5,488 phishing URLs | 10 (0.18%) would be vouched for. Most are genuine login pages mislabelled as phishing in the source data, such as Microsoft and Google Workspace sign-in URLs |
| Fresh OpenPhish feed, 300 URLs | **0** vouched for (176 on shared hosting, 124 unlisted) |

The four links still flagged are `signin.aws.amazon.com` and `appleid.apple.com` (subdomains not on the list), `www.dropbox.com/login` (Dropbox is excluded because it hosts shared files) and an MDN page that the model scores 0.504.

## Limits

- Being listed means a domain is long established, not that every page on it is safe. A compromised account page or user content at a path (a social-media profile, a shared note) on a listed domain inherits the domain's standing.
- The shared-hosting list is necessarily incomplete. New free-hosting platforms appear constantly.
- The list is a snapshot. Rankings change, and the list should be rebuilt periodically.
- This is a correction layer, not a fix to the model. The model itself still over-flags sign-in pages on any site that is not listed.

## Next: fix the model (planned v4)

The lasting fix belongs in the research repository: add genuine sign-in and account URLs from legitimate services to the legitimate class, retrain, and re-run the evaluation on a fresh domain-disjoint test set. Because the v3 test set has already been used, v4 needs a new held-out set, and the manuscript's numbers will change. The sign-in vocabulary bias above is itself a finding worth reporting.
