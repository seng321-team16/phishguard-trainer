# Personal Defence Notes – Murat Yatağan

| Field | Content |
|---|---|
| Task | T-85 |
| Role | Product Owner |
| GitHub username | `myatagan` |
| Product state | Final submission, 27 December 2026; verify release tag before presenting |
| My slides | 2 – Problem and goal; 3 – Scope and backlog |
| My demo part | Block 4 – Scenario content and statistics (4:40–5:40) |
| Related work | Product vision, backlog, seed scenario content, indicator vocabulary, decision log, US-16 acceptance rules |

These notes are my preparation for the individual defence. The official repository records are the evidence. They distinguish Product Owner decisions and content from implementation completed by other team members.

## 1. My role in the project

As Product Owner, I was responsible for making clear **what problem we were solving, for whom, what the MVP needed to include, and how the team would know that a feature was acceptable**.

My main responsibilities were:

- Define and maintain the product vision, scope and domain boundaries.
- Own and prioritise the product backlog and clarify acceptance criteria.
- Resolve product-level ambiguities with documented decisions.
- Define and validate the training scenario content and indicator vocabulary.
- Own the product requirements and acceptance rules for administrator statistics.
- Review delivered work against the agreed product requirements.

I was not the lead architect or the primary implementer of the application. In particular, Ali Kaan Demiralp authored the implementation PR for the seed script and the administrator statistics feature. My contribution was the product ownership, content/rules and acceptance decisions behind those features.

## 2. My work and evidence

| Area | What I contributed | Evidence |
|---|---|---|
| Product vision and scope | Defined the simulator-only purpose, intended learner, product boundaries and safe-content constraints. | Sprint 1 vision and scope documents; [CONTRIBUTIONS.md](../../../CONTRIBUTIONS.md) |
| Backlog ownership | Reviewed and prioritised the 25 user stories, preserving the Must / Should / Could scope and the MVP focus. | [Refined Product Backlog](../../sprint-2/03-Refined-Product-Backlog.md); [PR #71](https://github.com/seng321-team16/phishguard-trainer/pull/71) |
| Product decisions | Owned D-01–D-19, resolving all 19 open SRS questions (OI-01–OI-19) so implementation and tests used explicit rules. | [Decision Log](../../process/decision-log.md); [PR #157](https://github.com/seng321-team16/phishguard-trainer/pull/157) reviewed and approved |
| Scenario library | Prepared and validated the scenario content and its product rules: 30 scenarios, 18 phishing and 12 legitimate, balanced across difficulty, invented organisations and reserved domains. | [US-06](https://github.com/seng321-team16/phishguard-trainer/issues/8); [PR #158](https://github.com/seng321-team16/phishguard-trainer/pull/158) reviewed and approved |
| Indicator vocabulary | Defined the nine red-flag indicators with learner-facing names, descriptions and examples so the same terms could be used consistently. | [Indicator Vocabulary](../../product/indicator-vocabulary.md); [US-07](https://github.com/seng321-team16/phishguard-trainer/issues/9) |
| Administrator statistics | Owned US-16 and D-11: which aggregate measures the admin sees, how they are calculated and how hardest scenarios are ranked. | [US-16](https://github.com/seng321-team16/phishguard-trainer/issues/18); [PR #191](https://github.com/seng321-team16/phishguard-trainer/pull/191) implemented by Ali Kaan Demiralp |
| Sprint 2 review | Reviewed and approved PRs #67, #74 and #78. | [PR #67](https://github.com/seng321-team16/phishguard-trainer/pull/67), [PR #74](https://github.com/seng321-team16/phishguard-trainer/pull/74), [PR #78](https://github.com/seng321-team16/phishguard-trainer/pull/78) |

### Important attribution

- I owned the scenario-library requirements and prepared/validated the scenario content. The idempotent seed script and its implementation PR #158 were authored by Ali Kaan Demiralp.
- I defined the indicator vocabulary as Product Owner; the shared application constants and their integration were implemented in code by the development team.
- I defined the administrator-statistics requirements and D-11 acceptance rules. Ali Kaan Demiralp authored PR #191 and implemented the statistics API and screen.
- I reviewed and approved PRs #157 and #158. A review/approval is not the same as being the author of the implementation.

## 3. Slide 2 – Problem and goal (about 1 minute)

### Suggested spoken explanation

"Phishing messages are designed to look like ordinary messages. A person who has only read security advice may still struggle to recognise the warning signs in a real-looking inbox. Our goal was to let users practise that judgement in a safe environment.

PhishGuard Trainer presents invented email-like messages. The learner decides whether each message is phishing or legitimate, receives immediate feedback about the visible red flags, and can review their score and session history.

There are two roles: learner and administrator. The learner practises; the administrator manages the training content and sees aggregate statistics.

We deliberately kept the product as a simulator. It does not send email, contact real targets or use real brands. The examples use fictional organisations and reserved domains. This keeps the exercise safe while allowing learners to practise recognising common warning signs."

### If asked why it is a simulator

"Because the learning objective is recognition and decision-making, not sending phishing campaigns. A local simulator lets us demonstrate the learning loop without contacting real people or systems."

### Evidence to point to

- Product vision and scope documents in `docs/sprint-1/`.
- FR-23 and the safe-domain rules in the requirements traceability material.
- The feedback screenshot named in the T-83 outline: `docs/sprint-3/evidence/AC-10.6-feedback-panel.png`.

## 4. Slide 3 – Scope and backlog (about 1 minute)

### The numbers to remember

- 25 user stories in total.
- 18 Must, 5 Should and 2 Could.
- Refined backlog estimates: 73 Must points, 16 Should points and 8 Could points (97 points total).
- 19 Product Owner decisions, D-01 through D-19, resolving OI-01 through OI-19.

### How to explain the prioritisation

"The backlog was prioritised around delivering a usable and safe minimum product. Must items represent the capabilities and safeguards required for the MVP to work: accounts and access control, the training journey, scenario content, scoring, administration basics, deployment and quality controls. Should items add important value but are the first scope to reconsider if time becomes constrained. Could items are optional enhancements that should only be attempted after the MVP works.

The refined backlog explicitly says that the security stories US-01 to US-05 are not candidates for descoping. If the team's capacity is lower than planned, Could items are removed first, then Should items. That gave the team a consistent way to make scope decisions rather than deciding feature by feature under deadline pressure."

### Be precise about delivery status

Do not say that every criterion or every planned enhancement was completed. The final traceability records the following:

- Must functional requirements: 68 of 68 met.
- Should functional requirements: 11 of 12 met; the registration rate limit (FR-16) remains unimplemented.
- Could functional requirements: 1 of 5 met and 1 partly met; the difficulty filter works in the API only.
- The score-history chart is not built.
- Password reset (US-24) is not built.
- Usability sessions were not held; do not claim a SUS score or user-study result.

A useful answer is: "We delivered the core scope and recorded the remaining gaps explicitly in the traceability matrix. We prefer to state a known limitation clearly rather than call an unimplemented criterion complete."

### Why the decision log mattered

"The SRS had open questions that could otherwise have been interpreted differently by developers and testers. I recorded a Product Owner decision for each one. This made acceptance criteria testable and gave the team one agreed rule. For example, D-03 specifies score rounding, D-09 specifies the seed-library distribution, D-11 defines administrator statistics, and D-13 fixes the indicator vocabulary."

## 5. Product decisions I should be ready to explain

| Decision | Rule | Why it matters |
|---|---|---|
| D-03 – Score rounding | Round half up to a whole number. | Everyone sees the same predictable score. |
| D-04 – Incomplete session | Completing with unanswered scenarios is rejected with 409; the session remains open and no result is stored. | A result should represent a completed session. |
| D-09 – Seed distribution | 30 scenarios: 18 phishing and 12 legitimate, with 10 in each difficulty band. | Learners need both positive and negative examples, not only obvious phishing. |
| D-11 – Admin statistics | Average score rounded half up to one decimal; up to five hardest scenarios ranked by lowest correct-verdict rate; ties by scenario title. | Admins can identify content that may need clearer explanations without inspecting an individual's answers. |
| D-13 – Indicator vocabulary | One fixed list of nine indicator codes; names and descriptions are consistent across API and UI. | Learners and administrators use the same language. |

D-01–D-19 are all recorded as accepted in the Decision Log. I should explain the product reasoning behind a decision, while referring technical implementation details to the relevant team member.

## 6. Demo Block 4 – Scenario content and statistics (4:40–5:40)

Follow the T-83 [Demo Script](Demo-Script.md). The planned demo has me presenting Block 4. The script's presenter table also identifies the hand-off: Furkan Berkay Öztürk operates the admin screen for this block while I explain the product content and statistics.

### Demo sequence

**4:40 – Admin login and scenario library**

Say:

"The training library contains 30 scenarios: 18 phishing and 12 legitimate, with examples across easy, medium and hard difficulty. The organisations are invented and the addresses use reserved domains. This gives learners realistic practice without using real brands or contacting real targets."

**5:00 – Open Statistics**

Say:

"An administrator has access to the scenario-management and statistics areas. The statistics summarise the use of the training system: total users, completed sessions and average score."

Point to the values on screen. Do not invent or memorise figures; read the values shown by the running demo.

**5:15 – Hardest scenarios**

Say:

"This list ranks scenarios by the lowest rate of correct verdicts. It helps the Product Owner and administrators identify which training messages may need a clearer explanation. These are aggregate results: the screen does not expose an individual learner's answers."

**5:30 – Indicator vocabulary (if time allows)**

Say:

"The feedback uses a fixed vocabulary of nine indicators. The same red-flag names and descriptions are used consistently, so a learner sees the same terminology in the scenario feedback and the administration tools."

### Important D-11 detail

If asked how the hardest scenarios are selected:

"We calculate the correct-verdict rate for each scenario and show up to five scenarios with the lowest rate. If rates tie, scenario title determines the order. The average score is rounded half up to one decimal. These rules were agreed before implementation and recorded as D-11."

### Demo safety and recovery

- Do not refresh the browser while logged in; the token is held in memory and a reload ends the login.
- Use the demo data prepared by the T-83 script. Do not create improvised records during the presentation.
- Read the statistics from the live screen; the figures depend on the prepared demo data.
- The T-83 script says a statistics screenshot was not yet present in the repository at its 26 December check. Take and verify one during rehearsal if a screenshot is required.
- If the live statistics page fails, explain the D-11 rules and show the repository evidence; do not pretend the live screen worked.

## 7. Likely jury questions and suggested answers

**Q1. Who is the target user, and what problem does the product solve?**

"A person who needs to improve their ability to distinguish phishing from legitimate messages. The product lets them practise on invented messages and immediately learn from the red flags they missed."

**Q2. Why did you avoid real brands and real phishing emails?**

"That is a deliberate product-safety boundary. The purpose is to teach recognition, not to impersonate a real organisation or direct users to a real target. We use fictional names and reserved domains, and the seed content is checked against those rules."

**Q3. How did you decide Must, Should and Could?**

"We prioritised the minimum safe learning experience first. Account security, the training flow, scenario content, scoring and the infrastructure needed to run and verify the product are core. Supporting features were placed in Should, and optional enhancements in Could. The refined backlog states that security stories US-01 to US-05 cannot be descoped; when capacity is constrained, Could is removed before Should."

**Q4. Why are there legitimate scenarios as well as phishing scenarios?**

"If every example were phishing, the learner could simply assume every message is dangerous. Legitimate examples teach the learner to evaluate evidence instead of guessing. The agreed library contains 18 phishing and 12 legitimate scenarios."

**Q5. Why have nine indicators?**

"They form a fixed, understandable vocabulary of common warning signs. Each has a code, a learner-facing name, a plain-language description and an example. A fixed list makes the feedback consistent and testable."

**Q6. How do you know the hardest scenarios are actually difficult?**

"We use the observed correct-verdict rate from completed sessions. The lowest rate identifies the scenarios learners most often misjudge. The list is based on aggregate outcomes, not an administrator's subjective label."

**Q7. Why does the administrator not see individual answers on the statistics page?**

"The purpose of this feature is to understand overall training performance and identify difficult content. Aggregate statistics meet that need without exposing personal answer histories."

**Q8. Did you implement the statistics page yourself?**

"I owned the US-16 product requirement and defined its acceptance rules in D-11. Ali Kaan Demiralp implemented the statistics API and screen in PR #191. My responsibility was to specify what the feature should show and how the results should be calculated, then track its delivery."

**Q9. What would you improve next?**

"I would first address the documented gaps: hold the planned usability sessions, complete or explicitly rescope the remaining requirements, and consider the registration rate limit and missing history chart. I would also use the aggregate hardest-scenario results to review and improve explanations in the content library."

**Q10. What was the most important Product Owner contribution?**

"Turning ambiguous requirements into explicit, testable product rules. The decision log resolved 19 open questions, and the backlog and acceptance criteria gave the team a shared definition of what to build and how to accept it."

## 8. One-sentence contribution statement for slide 16

Use this corrected version, which distinguishes product ownership from implementation:

"As Product Owner, I defined and prioritised the product scope, recorded the 19 acceptance decisions, prepared the scenario content and indicator vocabulary, and specified the administrator-statistics rules; the implementation was delivered and reviewed through the team's pull-request process."

## 9. Final rehearsal checklist

- [ ] I can explain the product problem and safe simulator boundary in one minute.
- [ ] I can state 25 stories, 18 Must, 5 Should and 2 Could without hesitation.
- [ ] I can explain why security stories are not candidates for descoping.
- [ ] I can explain D-09, D-11 and D-13 in plain language.
- [ ] I can distinguish my product ownership from Ali Kaan Demiralp's implementation work on PRs #158 and #191.
- [ ] I have rehearsed the one-minute Block 4 with the admin account and prepared demo data.
- [ ] I can read the live statistics without inventing values.
- [ ] I can state the known gaps honestly: registration rate limit, history chart, password reset, difficulty filter only in API, and usability sessions not held.
- [ ] I have checked the T-83 outline and demo script for any last-minute changes before presenting.

## 10. Source of truth

- [Defence Outline – T-83](Defense-Outline.md)
- [Demo Script – T-83](Demo-Script.md)
- [Refined Product Backlog](../../sprint-2/03-Refined-Product-Backlog.md)
- [Decision Log](../../process/decision-log.md)
- [Indicator Vocabulary](../../product/indicator-vocabulary.md)
- [US-06 – Seed scenario library](https://github.com/seng321-team16/phishguard-trainer/issues/8)
- [US-07 – Indicator vocabulary](https://github.com/seng321-team16/phishguard-trainer/issues/9)
- [US-16 – Admin statistics](https://github.com/seng321-team16/phishguard-trainer/issues/18)
- [PR #157 – Decision log](https://github.com/seng321-team16/phishguard-trainer/pull/157)
- [PR #158 – Seed scenarios and idempotent seed script](https://github.com/seng321-team16/phishguard-trainer/pull/158)
- [PR #191 – Admin statistics implementation](https://github.com/seng321-team16/phishguard-trainer/pull/191)
- [CONTRIBUTIONS.md](../../../CONTRIBUTIONS.md)
