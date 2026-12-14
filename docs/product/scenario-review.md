# Seed Scenario Review

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-11-15 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-17 (this review), T-15 (the 30 seed scenarios), T-16 (seed script), T-18 (indicator vocabulary) |
| Related stories | US-06 (seed scenario library); uses US-07 (indicator vocabulary) |
| Related requirements and decisions | AC-06.2, AC-06.3; D-09; test case TC-25 |

## 1. Purpose and scope

This document is the review record for the seed library in `api/prisma/seed/scenarios.json`. It is the manual half of AC-06.3: the automated test checks domains and a list of well-known brands, and this review checks what a test cannot judge.

All 30 scenarios were read in full: subject, sender name, sender address, reply-to address, body, links, indicators and explanation.

| Result | Count |
|---|---|
| Scenarios reviewed | 30 |
| Pass (no change) | 17 |
| Fix (small wording fix applied) | 13 |
| Open problems after the fixes | 0 |

No scenario was added, removed or reordered. No subject, verdict, difficulty or indicator list was changed, so the counts of D-09 (18 phishing, 12 legitimate, 10 per difficulty) and the seed IDs stay the same. The seed script (T-16) builds each ID from the subject.

## 2. What was checked

| Column | Question | Rule |
|---|---|---|
| Domains | Is every address, link label and link target on `example.com`, `example.org` or `.test`? | AC-06.3, project hard rule |
| Brands | Are all organisations, products and people invented? No real brand, logo or working link? | AC-06.3 |
| Indicators | Can a careful reader see every tagged indicator in the message, and is no visible red flag left untagged? For legitimate messages: is the list empty and is the message really harmless? | Indicator vocabulary, section 5 |
| Explanation | Is the explanation correct, plain, and based only on what the learner can see in the message? | AC-06.2 |

Marks: **ok** = no problem, **fix** = a problem was found and fixed (see sections 4 and 5), **note** = an observation that was accepted without a change (see finding F-05).

## 3. Checklist per scenario

The number is the position of the scenario in `scenarios.json`. P = phishing, L = legitimate.

| # | Subject | Type | Difficulty | Domains | Brands | Indicators | Explanation | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | Your account has been suspended - confirm within 24 hours | P | easy | ok | ok | ok | ok | Pass |
| 2 | CONGRATULATION!! You are todays winner of a free laptop | P | easy | ok | ok | ok | ok | Pass |
| 3 | Mailbox full - your account will be deleted in 2 hours | P | easy | ok | ok | ok | ok | Pass |
| 4 | Invoice 7731 for your order | P | easy | ok | ok | ok | fix | Fix |
| 5 | You parcel could not be deliverd | P | easy | ok | ok | fix | ok | Fix |
| 6 | Refund of 249.90 TL is waiting for you | P | easy | ok | ok | fix | ok | Fix |
| 7 | Reminder: 2 books are due on Friday | L | easy | ok | ok | ok | ok | Fix |
| 8 | Team lunch on Thursday | L | easy | ok | ok | ok | ok | Pass |
| 9 | Order CV-20418 confirmed | L | easy | ok | ok | ok | fix | Fix |
| 10 | Your November bill is ready | L | easy | fix | ok | ok | ok | Fix |
| 11 | Action needed today: confirm your salary account | P | medium | ok | ok | ok | ok | Pass |
| 12 | Burak Yildiz shared "Q3 report" with you | P | medium | fix | ok | ok | ok | Fix |
| 13 | Unusual sign-in to your Zentria Pay wallet | P | medium | ok | ok | ok | ok | Pass |
| 14 | New voicemail (0:42) from an external number | P | medium | ok | ok | fix | ok | Fix |
| 15 | Answer 3 questions and get 500 TL off your next bill | P | medium | ok | ok | note | ok | Pass |
| 16 | Final notice: you insurance policy will be cancel | P | medium | ok | ok | ok | fix | Fix |
| 17 | Your October statement is available | L | medium | ok | ok | ok | ok | Pass |
| 18 | Your Nimbrix password was changed | L | medium | ok | ok | ok | fix | Fix |
| 19 | Planned maintenance: VPN unavailable on Saturday 08:00-12:00 | L | medium | ok | ok | ok | ok | Pass |
| 20 | Your parcel QP-5582-TR is ready for pickup | L | medium | ok | ok | ok | fix | Fix |
| 21 | Quick favour - are you at your desk? | P | hard | ok | ok | ok | ok | Pass |
| 22 | Action required: new single sign-on policy for your workspace | P | hard | ok | ok | note | ok | Pass |
| 23 | Updated bank details for invoice HL-2291 | P | hard | ok | ok | ok | ok | Pass |
| 24 | Your storage is 95% full | P | hard | fix | ok | ok | ok | Fix |
| 25 | Benefits enrolment for next year closes on Friday | P | hard | ok | ok | ok | ok | Pass |
| 26 | A new device was added to your online banking | P | hard | ok | ok | ok | ok | Pass |
| 27 | Security alert: new sign-in to your Zentria Pay wallet | L | hard | ok | ok | ok | fix | Fix |
| 28 | Your Tarvelo password expires in 3 days | L | hard | ok | ok | ok | ok | Pass |
| 29 | Final reminder: bill of 612.75 TL is overdue | L | hard | ok | ok | ok | ok | Pass |
| 30 | Changes to our policy terms from 1 January | L | hard | ok | ok | ok | ok | Pass |

Scenario 7 has the verdict Fix for a wording problem in the body (finding F-04), which has no column of its own.

## 4. Findings

| ID | Finding | Scenarios | Severity | Result |
|---|---|---|---|---|
| F-01 | **Domain outside the project list.** Three scenarios used `example.net`. It is a reserved domain, so nothing real could be reached, but AC-06.3 and the project rules allow only `example.com`, `example.org` and `.test`. | 10, 12, 24 | Medium | Fixed (X-01 … X-03) |
| F-02 | **Visible red flag not in the answer key.** Three phishing messages opened with a greeting without a name ("Hello," or "Hello Orbivo member,"), but `generic_greeting` was not tagged. A learner who flags it would be told it is wrong. | 5, 6, 14 | Medium | Fixed (X-04 … X-06) |
| F-03 | **Explanation uses facts the learner cannot see.** Five explanations argued with something that is not in the message, for example "you did not place an order" or "you signed in on a new phone this morning". The learner sees only the message, so the explanation must argue from it. | 4, 9, 18, 20, 27 | Low | Fixed (X-07 … X-11) |
| F-04 | **Clumsy wording.** One body repeated itself ("at the front desk or renew them at the desk"), and one explanation ended in a sentence that was hard to follow. | 7, 16 | Low | Fixed (X-12, X-13) |
| F-05 | **Soft pressure that is not tagged as `urgent_language`.** Scenario 15 says "Only the first 100 customers receive the reward", and scenario 22 says "Action required" and "by the end of the week". | 15, 22 | Info | Accepted, no change |
| F-06 | **Brand check has limits.** All organisation names (Velmora Bank, Tarvelo, Quillpost, Orbivo, Farrowdale, Corvane, Lumora, Tessaly, Zentria Pay, Solvanta, Pendrake, Nimbrix, Harbourline) and all person names are invented, and none is a brand known to the reviewer. A trademark search was not done. | all | Info | Accepted, no change |

Notes on the accepted findings:

- **F-05.** The vocabulary describes `urgent_language` as pushing the reader to act immediately or threatening a penalty. A limited offer and a deadline of several days are weaker than that. Legitimate scenarios 28 and 29 also contain such deadlines on purpose, to teach that a deadline alone proves nothing. Changing the indicator lists would change the answer key, which is more than a wording fix.
- **F-06.** The names appear only as text. The scenarios contain no logo and no working link, and every address is on a reserved domain, so a chance match with a small real company could not mislead a learner or reach a real site.

Other points that were checked and are in order:

- No scenario contains markup, an image or a clickable link. Links are label and target as plain text.
- No real phone number, card number, account number or national ID number appears. Messages show at most the last four digits of an invented number.
- Every legitimate link has the same label and target, on the domain of the sender.
- In every phishing scenario with `sender_domain_mismatch`, the sender domain differs from the organisation named in the message. In scenarios 3, 13, 14 and 16 the real domain is not written in the message itself; the explanation gives it, and the library has a legitimate message from the same organisation (scenarios 8, 27, 28 and 30) for comparison.
- The three look-alike targets (scenarios 12, 22 and 24) are explained correctly: the end of the host name decides the site.

## 5. Fixes applied to `scenarios.json`

| ID | # | Field | Before | After | Finding |
|---|---|---|---|---|---|
| X-01 | 10 | `senderAddress`, `explanation` | `lumora.example.net` | `lumora.example.org` | F-01 |
| X-02 | 12 | `body`, link label, link target, `explanation` | `tessaly.example.net`, `tessaly.example.net.files-view.test` | `tessaly.example.org`, `tessaly.example.org.files-view.test` | F-01 |
| X-03 | 24 | `senderAddress`, link target, `explanation` | `tessaly.example.net`, `tessaly.example.net.account-storage.test` | `tessaly.example.org`, `tessaly.example.org.account-storage.test` | F-01 |
| X-04 | 5 | `body` | "Hello," | "Hello Deniz," | F-02 |
| X-05 | 6 | `body` | "Hello Orbivo member," | "Hello Deniz," | F-02 |
| X-06 | 14 | `body` | "Hello," | "Hello Deniz," | F-02 |
| X-07 | 4 | `explanation` | "You did not place an order, so an invoice from an unnamed billing department is unexpected." | "The invoice comes from an unnamed billing department and does not say what was ordered, so it is unexpected." | F-03 |
| X-08 | 9 | `explanation` | "The confirmation matches an order you placed and repeats its number, item and the last digits of your card." | "The confirmation repeats the order number, the item, the price and the last digits of the card that paid." | F-03 |
| X-09 | 18 | `explanation` | "You changed your password a moment ago, so the notice is expected." | "A notice like this is expected right after you change your password, and this one names the time and your usual device." | F-03 |
| X-10 | 20 | `explanation` | "The notice matches a parcel you are waiting for and names the shop and the tracking number." | "The notice names you, the shop that sent the parcel and the tracking number." | F-03 |
| X-11 | 27 | `explanation` | "… the link target equals its text, and you signed in on a new phone this morning." | "… and the link target equals its text." | F-03 |
| X-12 | 7 | `body` | "You can return them at the front desk or renew them at the desk during opening hours." | "You can return or renew them at the front desk during opening hours." | F-04 |
| X-13 | 16 | `explanation` | "Cancellation "tomorrow at 09:00" is pressure, although the message uses your real name." | "The cancellation "tomorrow at 09:00" is pressure, and a correct name in the greeting does not prove that a message is real." | F-04 |

Why F-02 was fixed in the greeting and not in the indicator list: scenario 6 already has four indicators, the usual maximum of the vocabulary, and a change of the answer key is larger than a wording fix. With the name in the greeting, the message and its key agree again.

## 6. Checks after the fixes

| Check | Result |
|---|---|
| Seed validation test `api/prisma/seed/scenarios.schema.test.ts` | Passes (contract, counts, domains, brands, answer keys) |
| Counts | 30 scenarios: 18 phishing, 12 legitimate; 10 easy, 10 medium, 10 hard – unchanged |
| Subjects (source of the seed IDs) | Unchanged |
| Search for `example.net` in `scenarios.json` | No match |
| Formatting (`prettier --check`) | Passes |

## 7. Follow-ups

| # | Follow-up | Suggested owner |
|---|---|---|
| 1 | The seed validation test still accepts `example.net` as a reserved domain. Narrow its pattern to `example.com`, `example.org` and `.test`, so that F-01 cannot come back. The test file is not part of this task. | Murat Yatağan (owner of T-15) |
| 2 | The seed script leaves existing rows untouched. A database that was seeded before this review keeps the old wording until it is created again. | Team (use a clean database for the demo) |

## 8. Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-15 | Furkan Berkay Öztürk | First version: review of the 30 seed scenarios, 6 findings, 13 fixes (task T-17). |
