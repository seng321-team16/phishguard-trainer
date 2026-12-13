# Indicator Vocabulary

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.1 |
| Date | 2026-11-18 |
| Owner | Murat Yatağan (`myatagan`) – Product Owner |
| Team | SENG 321 – Team 16 |
| Related tasks | T-18 (this document and the shared constants), T-15 (seed scenarios use these codes), T-25 (feedback panel shows the names and descriptions), T-36 (admin scenario form) |
| Related stories | US-07 (indicator vocabulary); used by US-06, US-10, US-12, US-15 |
| Related requirements and decisions | FR-25, FR-26, FR-27; D-13 |

## 1. Purpose

An **indicator** is a red flag that helps a learner recognise a phishing message. PhishGuard Trainer uses one fixed list of nine indicators. Scenarios are tagged with them, learners may flag them when they answer, and the feedback names the ones that were found and missed.

This document gives every indicator code its learner-facing name, a plain description and an example. The user interface and the API show exactly these names and descriptions, so a red flag is called the same thing everywhere (AC-07.3).

## 2. Where the list lives

| Place | Role |
|---|---|
| `IndicatorCode` enum in `api/openapi.yaml` | **Canonical list of codes** (D-13). A code exists only when it is in the contract. |
| `api/src/domain/indicators.ts` | The shared constants: code, name and description. The API reads the texts from here. |
| `web/src/features/training/indicators.ts` | Copy of the constants for the web build, which is made without the API sources. The test `web/src/features/training/indicators.test.ts` keeps it equal to the API list (accepted duplication, TD-05). |
| `api/src/domain/indicators.test.ts` | Unit test that reads the enum from `api/openapi.yaml` and compares it with the constants. It fails when a code is on one side only. |
| This document | Human-readable copy of the names and descriptions, plus examples for scenario authors. |

## 3. The vocabulary

All examples are invented. They use only the reserved domains `example.com`, `example.org` and `.test`, and no real brand. Addresses are shown as text, not as links.

| # | Code | Learner-facing name | Description | Example of the red flag |
|---|---|---|---|---|
| 1 | `sender_domain_mismatch` | Sender address does not match | The sender address comes from a different domain than the organisation the message claims to be from. | A message signed "Northwind Bank Customer Service" is sent from `support@northwind-bank.account-check.test`, while the bank writes from `@northwindbank.example.com`. |
| 2 | `urgent_language` | Urgent or threatening language | The message pushes you to act immediately or threatens a penalty, so that you do not stop to think. | "Your mailbox will be deleted in 2 hours. Confirm your account NOW to avoid losing all your messages." |
| 3 | `suspicious_link` | Suspicious link | A link leads to a different or look-alike address than the one its text or the sender suggests. | The link text says `portal.example.com/login`, but the real target is `http://portal-example.login-verify.test/session`. |
| 4 | `credential_request` | Asks for your password or personal data | The message asks you to enter or send a password, a verification code, card details or other private information. | "To keep your account active, reply to this e-mail with your username, your password and the code we just sent to your phone." |
| 5 | `unexpected_attachment` | Unexpected attachment | The message carries a file you did not ask for, often with a risky file type or a vague name. | A message from `billing@invoices.test` about an order you never placed has the attachment `Invoice_7731.pdf.exe`. |
| 6 | `generic_greeting` | Generic greeting | The message greets you with a general phrase instead of your name, although the real sender would know it. | A message about "your personal account" starts with "Dear valued customer" or "Dear user". |
| 7 | `spelling_grammar` | Spelling and grammar mistakes | The text contains spelling mistakes, odd wording or broken formatting that a professional sender would not publish. | "We has detect unusual activty on you account. Kindly to verifcation you informations." |
| 8 | `too_good_to_be_true` | Too good to be true | The message promises a prize, a refund or another reward that you did not expect and did nothing to earn. | "Congratulations! You have been selected to receive a free laptop. Claim your prize at `rewards.example.org/claim` today." |
| 9 | `mismatched_reply_to` | Reply goes to a different address | Your reply would be delivered to another address than the one the message appears to come from. | The message shows the sender `hr@company.example.com`, but its reply-to address is `hr-payroll@mailbox.test`. |

## 4. Rules

| Rule | Source |
|---|---|
| The list has exactly the nine codes of the `IndicatorCode` enum, in the order of the contract. | FR-25, D-13, AC-07.1 |
| Every code has one name and one description. Both are non-empty, and no two codes share a name or a description. | FR-26, D-13, AC-07.2 |
| A description is plain language and has at most 25 words. | T-18 |
| The same name and description are shown wherever the indicator appears. | FR-26, AC-07.3 |
| A request with a code that is not in the list is rejected with 400. The API validates requests against the contract enum. | FR-27, AC-07.4 |
| A scenario has zero or more indicators, each at most once. A legitimate message normally has none. | SRS data model, contract (`uniqueItems`) |
| Examples and scenario content use only `example.com`, `example.org` and `.test` domains, and no real brand, logo or working link. | AC-06.3 |

## 5. How to use the codes when writing scenarios

- Tag a phishing scenario with every indicator that a careful reader can really see in the message, usually one to four.
- Do not tag an indicator that is not visible in the message text, sender, reply-to address, link or attachment.
- `sender_domain_mismatch` is about the **sender** address; `mismatched_reply_to` is about the **reply-to** address; `suspicious_link` is about a **link target**. A message can have all three.
- `urgent_language` alone does not make a message phishing. Legitimate messages can be urgent too, which makes good practice material for harder scenarios.

## 6. How to change the vocabulary

The contract is the single source of truth, so a change always starts there.

1. Change the `IndicatorCode` enum in `api/openapi.yaml`. Contract changes belong to a task owned by Ali Kaan Demiralp.
2. Regenerate the contract types with `npm run gen:contract`.
3. Update `api/src/domain/indicators.ts` with the code, a unique name and a unique description, and make the same change in the web copy `web/src/features/training/indicators.ts`.
4. Update the table in section 3 of this document.
5. Run `npm test`. The drift test passes only when the contract and the constants hold the same codes, and the web test passes only when the web copy has the same codes, names and descriptions as the API list.

## 7. Traceability

| Item | Covered by |
|---|---|
| FR-25 – one fixed list used by the user interface and the API | Sections 2 and 3; `api/src/domain/indicators.ts` |
| FR-26 – name and plain description for every code, non-empty and unique | Section 3; unit test "indicator texts" |
| FR-27 – unknown code is rejected with 400 | Section 4; contract enum, enforced by request validation (T-12) |
| AC-07.1 – constants equal the contract enum | `api/src/domain/indicators.test.ts` |
| AC-07.2 – non-empty, unique names and descriptions | `api/src/domain/indicators.test.ts` |
| D-13 – the contract enum is canonical | Sections 2 and 6 |

## 8. Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-15 | Murat Yatağan | First version: nine indicators with name, description and example (task T-18). |
| 1.1 | 2026-11-18 | Murat Yatağan | Section 2 names the web copy of the constants and its test; section 6 adds the web copy to the change procedure (audit finding P7-11). |
