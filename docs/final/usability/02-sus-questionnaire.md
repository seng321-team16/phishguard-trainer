# System Usability Scale (SUS) – questionnaire

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 2026-11-16 |
| Owner | Duhan Kaan Şenol (`ThatsKafiBRO`) – Requirements & UX Engineer |
| Related tasks | T-80; measure QM-08 of NFR-08 |
| Source | J. Brooke, "SUS – A quick and dirty usability scale", 1996. The ten items are used unchanged; "system" means PhishGuard Trainer. |

Print section 1 once per participant.

---

## 1 Form

Participant code: `P__`  Date: `____-__-__`

You have just used **PhishGuard Trainer**. For each statement, mark **one** box that shows how much you agree. There are no right or wrong answers. If you are not sure, mark the middle box.

| # | Statement | 1 Strongly disagree | 2 | 3 | 4 | 5 Strongly agree |
|---|---|:-:|:-:|:-:|:-:|:-:|
| 1 | I think that I would like to use this system frequently. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 2 | I found the system unnecessarily complex. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 3 | I thought the system was easy to use. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 4 | I think that I would need the support of a technical person to be able to use this system. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 5 | I found the various functions in this system were well integrated. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 6 | I thought there was too much inconsistency in this system. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 7 | I would imagine that most people would learn to use this system very quickly. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 8 | I found the system very cumbersome to use. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 9 | I felt very confident using the system. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 10 | I needed to learn a lot of things before I could get going with this system. | ☐ | ☐ | ☐ | ☐ | ☐ |

---

## 2 Notes for the facilitator

- Hand the form over directly after the tasks, before any discussion.
- Item 8: if a participant asks, "cumbersome" may be explained as "awkward" or "tiring". Explain nothing else.
- If the participant speaks Turkish more comfortably, the facilitator may translate a statement aloud on request. Write "translated" in the notes of the observation sheet; the printed items stay as they are.
- Every item needs exactly one mark. A form with a missing or double mark is not scored (see `03-results-template.md`).

## 3 Scoring (QM-08)

The answers are numbers from 1 to 5.

| Items | Contribution of one item |
|---|---|
| Odd (1, 3, 5, 7, 9) – positive statements | answer − 1 |
| Even (2, 4, 6, 8, 10) – negative statements | 5 − answer |

SUS score of one participant = (sum of the ten contributions) × 2.5. The result lies between 0 and 100. It is a score, not a percentage.

Result for NFR-08 = mean of the participants' scores. Target: **≥ 70** with **≥ 5** participants.

Worked example of the formula only (not a participant): the answers 4, 2, 4, 2, 4, 2, 4, 2, 4, 2 give (3 + 3 + 3 + 3 + 3) + (3 + 3 + 3 + 3 + 3) = 30, and 30 × 2.5 = 75.

The calculation is done by `sus-score.mjs`, not by hand.
