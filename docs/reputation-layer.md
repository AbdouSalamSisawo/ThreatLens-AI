# Established-site check

ThreatLens's model reads only the text of a link. This page explains why that made it flag genuine sign-in pages, what was added to correct it, how the correction was measured, and how the model was then retrained: v4 was rejected, and v5 replaced v3.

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
| 50 real legitimate links (above) | With v3: 23 flagged without the check, **4** with it. With v5: 3 without, **1** with it (7 of the 50 links are on domains in v5's added training URLs) |
| Study dataset, 5,488 phishing URLs | 10 (0.18%) would be vouched for. Most are genuine login pages mislabelled as phishing in the source data, such as Microsoft and Google Workspace sign-in URLs |
| Fresh OpenPhish feed, 300 URLs | **0** vouched for (176 on shared hosting, 124 unlisted) |

The sign-in URLs collected for the v4 experiment gave a larger check of the app with model v3 plus this list. These URLs are now part of v5's training data, so this table is not repeated for v5:

| Majestic rank of the site | Sign-in URLs | Flagged by the model alone | Flagged by the app |
|---|---|---|---|
| 1-1,000 | 360 | 82.8% | **7.5%** |
| 1,001-10,000 | 409 | 79.7% | **3.9%** |
| Above 10,000 | 393 | 83.7% | **83.7%** |

The list is built from the same ranking, so its coverage of the top 10,000 is expected, not a finding. The last row is the real limit: sign-in pages of smaller sites get no help. In the top 1,000, most of a sample of the remaining flags were redirect or OAuth links that carry another site's address.

Of the 50 links above, the four still flagged are `signin.aws.amazon.com` and `appleid.apple.com` (subdomains not on the list), `www.dropbox.com/login` (Dropbox is excluded because it hosts shared files) and an MDN page that the model scores 0.504.

## Limits

- Being listed means a domain is long established, not that every page on it is safe. A compromised account page or user content at a path (a social-media profile, a shared note) on a listed domain inherits the domain's standing.
- The shared-hosting list is necessarily incomplete. New free-hosting platforms appear constantly.
- The list is a snapshot. Rankings change, and the list should be rebuilt periodically.
- This is a correction layer, not a fix to the model. With v3 the model flagged about 84% of genuine sign-in pages of unlisted sites; with v5 it flags about 23% (below).

## Retraining the model (v4): tried and rejected

On 13 December 2026 the model was retrained in the [research repository](https://github.com/AbdouSalamSisawo/Research_04_Phishing-url-detection-ML) with 772 genuine sign-in URLs added to the legitimate class. The rule for replacing v3 was committed before training. v4 met one of its four conditions, so **v3.0.0 stays deployed**.

| Condition | Without the added URLs | v4 | Limit | Met |
|---|---|---|---|---|
| Sign-in pages wrongly flagged (350 URLs, never trained on) | 80.6% | 4.6% | at least 10 points lower | Yes |
| Test PR-AUC | 0.950 | 0.938 | at most 0.010 lower | No |
| Test recall | 86.0% | 82.1% | at most 2 points lower | No |
| OpenPhish recall | 90.3% | 85.3% | at most 3 points lower | No |

v4 fixed the false alarms but missed more phishing, mostly phishing pages that use sign-in words themselves. From the address alone, a genuine and a fake sign-in page can look nearly the same; knowing who owns the domain is what separates them, and that is what this check adds.

## Retraining with a smaller weight (v5): deployed

An exploratory follow-up suggested that giving the added URLs a smaller training weight keeps most of the benefit at a lower cost. Because v4's evaluation data had shaped that idea, v5 was tested on new data, under a second rule committed before training ([`docs/v5_protocol.md`](https://github.com/AbdouSalamSisawo/Research_04_Phishing-url-detection-ML/blob/main/docs/v5_protocol.md)). v5 keeps v3's exact configuration and adds all 1,125 sign-in URLs at weight 0.15, a value chosen on training data alone. It met all five conditions, so **v5.0.0 replaced v3 on 13 December 2026**.

| Condition | v3 configuration | v5 | Limit | Met |
|---|---|---|---|---|
| Sign-in pages wrongly flagged (397 URLs of sites ranked above 10,000, never trained on) | 83.6% | 19.4% | at least 10 points lower | Yes |
| Test PR-AUC | 0.945 | 0.939 | at most 0.010 lower | Yes |
| Test recall | 86.1% | 84.5% | at most 2 points lower | Yes |
| OpenPhish recall, 29 Oct. 2026 snapshot (300) | 90.7% | 90.0% | at most 3 points lower | Yes |
| OpenPhish recall, Nov.–Dec. 2026 (927) | 69.6% | 69.5% | at most 3 points lower | Yes |

For the app as deployed (refit model plus this list), the 409 sign-in URLs of sites ranked above 10,000 are flagged **81.7%** of the time with v3 and **23.0%** with v5. The list covers none of these sites, so the gain is the model's.

v5 still gives something up: recall on phishing URLs with sign-in words fell from 95.8% to 89.6% on the test set. The established-site check stays on, because it still corrects the top 10,000 sites, and about one in five sign-in pages of smaller sites is still flagged.
