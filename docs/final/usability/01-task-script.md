# Usability test – task script (facilitator guide)

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 2026-11-16 |
| Owner | Duhan Kaan Şenol (`ThatsKafiBRO`) – Requirements & UX Engineer |
| Related tasks | T-80; flows FLOW-01, FLOW-03 and FLOW-04 of `docs/sprint-2/05-User-Flows.md` |
| Measures | NFR-07 (QM-07), NFR-08 (QM-08) |

One session takes about 15 minutes: 2 minutes introduction, at most 10 minutes for the tasks, 3 minutes for the questionnaire.

## 1 Participants

- At least **5** classmates. More is better; 5 is the minimum of NFR-08.
- **Not** members of Team 16, and they have **not** seen PhishGuard Trainer before (no demo, no screenshots).
- One participant at a time. The next participant must not watch the session before theirs.

## 2 Preparation (once)

| # | Step |
|---|---|
| 1 | Use the demo laptop. Start the stack with `docker compose up -d --wait` and check that `http://localhost:8080` shows the login screen. |
| 2 | Use Chrome, window maximised, zoom 100 %, screen 1366×768 or larger. Write the browser, the screen size and the laptop model on the first observation sheet. |
| 3 | Print one observation sheet (`03-results-template.md`, section 1) and one SUS form (`02-sus-questionnaire.md`) per participant. |
| 4 | Have a stopwatch with lap times ready (a phone is enough). A screen recording is optional; if you record, record the screen only, never the face, and delete the file after the times are checked. |
| 5 | Run the whole script once with a team member to practise. Do **not** put that run into `results.csv`. |

## 3 Before every participant

| # | Step |
|---|---|
| 1 | Open a new private (incognito) window on `http://localhost:8080/login`, so that nothing is pre-filled and no earlier user is logged in. |
| 2 | Reset the stopwatch. |
| 3 | Give the participant the next code (`P1`, `P2`, …). Do not write the name down. |

## 4 Introduction (read aloud)

> Thank you for helping. We are testing a web application our team built for the software engineering course. It trains people to recognise phishing emails.
>
> We are testing the application, not you. If something is hard to find, that is our problem and exactly what we want to learn.
>
> I will give you three small tasks, one after the other. Please do them as you would on your own. I will measure the time, but there is no hurry and no score for you.
>
> I am not allowed to help. If you are really stuck, say so and I will give a hint; that is fine and I only note it.
>
> Please use an invented user name and an invented email address that ends in `@example.com`, and a password that you do not use anywhere else. We do not write down your name. You can stop at any time.
>
> Afterwards I will ask you to fill in a short form with ten questions. Do you have any question before we start?

Do not explain the product further. Do not point at the screen.

## 5 Tasks

Read each task aloud exactly as written and hand it over on paper. Do not use the words of the buttons in any other way than the text below.

| Task | Text for the participant | Starts when | Ends when (success) |
|---|---|---|---|
| **T1** Register and log in | "You are new here. Create an account for yourself and get into the application." | The participant opens the registration screen (**start the stopwatch = t0**) | The home screen is shown after login (**lap 1**) |
| **T2** Complete one session | "Now do one training session from beginning to end, until you see your result." | Directly after T1; do not stop the stopwatch | The session summary with the score is shown (**lap 2**) |
| **T3** Find the history | "Find the place where your past results are listed, and tell me the score of the session you just finished." | Read the task, then press lap as you finish reading (**lap 3 = start of T3**) | The participant reads the correct score aloud from the history screen (**lap 4**) |

Notes for the facilitator:

- **t0** is the moment the registration screen is on the screen, not the moment the login screen is. The step from the login screen to the registration screen is observed (did they find *Create account*?) but is outside the NFR-07 clock. Write the seconds it took in the notes if it was slow.
- T1 and T2 run on one clock without a pause, because NFR-07 measures "registration screen opened → score shown".
- In T2 the participant decides alone how to answer. Do not comment on right or wrong verdicts. The default session has 10 scenarios; if the participant changes the number, let them and write the number down.
- Read the score on the summary screen yourself and write it on the sheet; it is needed to check T3.

## 6 Hints and when a task counts as "with help"

Wait at least **30 seconds** of visible standstill, or until the participant asks, before giving a hint. Use the hints in this order and tick each one on the sheet.

| Level | Hint | Counts as help |
|---|---|---|
| 0 | "What would you try next?" or repeating the task text | No |
| 1 | Naming the area: "Look at the top of the page." / "Read the message under the field." | **Yes** |
| 2 | Naming the control: "Choose *Create account*." | **Yes** |

- A participant finished **without help** when the number of level 1 and level 2 hints in T1 and T2 together is 0.
- Stop a task after **5 minutes** without progress (T1, T3) or **10 minutes** (T2). Mark it as *not completed*, show the way, and go on with the next task. The time of a task that was not completed is not used in the median; the participant counts as "not without help".

## 7 What to watch for

Write down what happens, in the participant's words where possible. Places where earlier checks suggest trouble:

| Place | Question |
|---|---|
| Login screen (SCR-01) | Is the way to the registration found at once? |
| Registration (SCR-02) | Is the password rule (12 to 128 characters) understood before or only after an error? How many attempts are needed? |
| After registration | The user is sent back to the login screen and must log in (FLOW-01, step 4). Is that expected, or does it confuse? |
| Home (SCR-03) | Is starting a session obvious? |
| Scenario (SCR-04) | Are the two verdicts and the optional indicator checklist understood? Does anybody try to click a link in the message? |
| Feedback (SCR-05) | Is the feedback read? Is the button to the next scenario found without scrolling (known defect E2E-D01: for long feedback the button needs scrolling at 1366×768)? |
| Summary (SCR-06) | Is the score understood? |
| History (SCR-07) | Is the history found from the navigation or from the summary? Is the trend indicator understood? |

## 8 After the tasks

1. Stop the stopwatch and write the four lap times on the sheet.
2. Hand over the SUS form. Say: "Please answer all ten questions about the application you just used. If you are not sure, mark the middle." Do not discuss the questions while they answer.
3. Check that all ten items have exactly one mark before the participant leaves.
4. Ask the three closing questions of the observation sheet and write the answers down.
5. Thank the participant. Close the private window.

## 9 After all sessions

1. Type one row per participant into `results.csv` (rules: `03-results-template.md`, section 2).
2. Run `node docs/final/usability/sus-score.mjs` and correct every typing error it reports.
3. Keep the paper sheets until the course is graded. They carry no names.
4. Run `/task T-80` again to complete the report.
