# Changelog

All notable changes to Chompbook (formerly PES). Versions follow semver; every new version on a store branch becomes a GitHub Release (docs/BRANCHES.md).

## 2.2.0 — 2026-12-29

- **Chompbook is completely free now.** The Chompbook Pro subscription is no longer sold and its screens are gone. Lessons without AI, the free courses and AI with your own free key work as before.
- **Reports go by e-mail.** "Report this lesson" and "Send to the developer" open your mail or sharing app with the text ready; the app no longer sends anything to our server.
- **New address:** the privacy policy, terms and support moved to garageclubgames.ru. Links to the policy and the terms are in Settings → About.

## 2.1.2 — 2026-11-28

- **A lesson that failed in the background is tried again by itself.** If the second try fails too, a notification says "trying again" (a tap opens the lesson), and the tries go on with longer pauses (5 in all); only then "Couldn't prepare the lesson". Errors another try can't fix (no key, no credits) are not retried.
- **Stop at any time:** "Stop" in the "Preparing your lesson" and "trying again" notifications, or the close button on the loading screen, stops the preparation and the retries.

## 2.1.1 — 2026-11-28

- **Fixed:** skipping the placement test from inside it left an empty screen; now the first lesson's preparation shows at once.
- **Fixed:** "Your lesson is ready" could wait behind the "Alarms & reminders" settings screen until you opened the app. Notifications (and reminders) no longer ask for exact alarms.
- **Fixed:** a lesson prepared in the background could stand still for hours behind "Preparing your lesson" on some phones (Xiaomi and others froze the app's web layer). It now keeps running, and the notification never stays longer than 20 minutes.
- If preparing fails while you're away, a notification says so; a tap tries again.
- Free thinking models on OpenRouter that ran out of room ("finish_reason: length") are asked to think briefly on the second try.

## 2.1.0 — 2026-11-28

- **Lessons get ready in the background:** you can switch to another app while an AI lesson is being written. Chompbook keeps working (a "Preparing your lesson" notification shows it) and tells you with a notification when the lesson is ready; a tap opens it. On the loading screen, "Notify me when it's ready" lets you leave at once.
- **The first lesson is written while you take the placement test:** it used to start only after the test. If the test shows you already know everything in it, it is written again; otherwise it's ready the moment you finish.
- **No more questions about references and authors:** lessons and questions from PDFs (clinical guidelines, papers, textbooks) no longer use the reference list, the list of authors with their workplaces or the table of contents. Fill-in-the-gap questions also skip abbreviation lists and drug tables, and the page numbers glued to the start of PDF pages are gone.

## 2.0.2 — 2026-11-15

- **The worm looks where it crawls:** in the waiting game the worm's face now points up, the way it moves, instead of looking back at you.
- **RuStore build:** CI also builds `Chompbook-x.y.z-rustore.apk` for RuStore (Russia, Belarus and other CIS countries): Chompbook Pro is sold through RuStore Pay with Russian-law documents and a consent to personal data processing before paying; Pro lessons there use models available in those countries. No Google sign-in for a Gemini key and no Google Play rating card in this build.

## 2.0.1 — 2026-11-15

- **Free Gemini works with Google's new keys:** Google AI Studio now issues keys that start with `AQ.` instead of `AIza`. Chompbook recognises them (the key is picked up from the clipboard again and "Save key" works) and talks to Gemini over Google's native API, which accepts both kinds of keys.
- **"Check" in Settings → AI really checks:** it asks the AI and shows what it answered (working, key rejected, out of credits) instead of just saying "Works". Chompbook AI without an active Pro now says so right away and opens the Pro screen, and lessons don't try it at all.
- **A tidier worm in the waiting game:** the face leads the way the worm crawls and the body tapers neatly into the tail.

## 2.0.0 — 2026-11-15

**Meet the bookworm.** The app gets its mascot: a green bookworm in round glasses, drawn illustrations instead of plain icons.

- **The waiting game, redrawn:** the worm's garden is now a drawn meadow with leaves, pebbles and flowers. The worm makes faces — looks where it crawls, chomps on a page, gets dizzy after a hit — books, pages and apples are illustrated, the bird's shadow grows before a real bird dives in, and moles peek out of their holes. Lives are drawn apples.
- **The bookworm on the screens:** welcoming you on the first screen, waiting on empty Home and History, reading while the result is counted, celebrating a finished lesson (with a torch on a streak week), apologising when a lesson can't be prepared, inspecting books before the placement test, sleeping on a book when you pick rest days and tired when energy runs out.
- **Drawn icons:** energy, streak and streak freezes on Home, Progress, the energy card and the result screen.
- **Medals:** six badges (first lesson, 7- and 30-day streaks, a perfect lesson, a clean week, a finished skillset) have drawn medals; locked ones are shown greyed so you can see what's ahead.
- **Course covers:** each free course shows the bookworm studying its subject.
- **Pro** has its own picture: the bookworm in a crown on golden books.

## 1.3.0 — 2026-11-12

- **More book formats:** Sources now take FB2 books (also zipped, `.fb2.zip`, in any encoding such as windows-1251), DRM-free Kindle books (MOBI, AZW, AZW3) and OpenDocument text (ODT, LibreOffice). Chapters become headings and footnotes stay out of the lessons; the book's own title is used. FB2 and Kindle files show up in the phone's file chooser even when Android doesn't know their type.
- **Clear answers instead of junk:** a copy-protected Kindle book, a DjVu scan (with a tip to convert it to PDF) or any other unreadable file now gets a plain explanation instead of being imported as garbage.

## 1.2.0 — 2026-11-11

- **Kazakh and Turkish:** the app now speaks Қазақша and Türkçe — all screens, the language picker, Android's per-app language list, lessons written in these languages and speech for Kazakh text. All five free courses (How to learn effectively, AI literacy, Data and spreadsheets, Financial literacy, Critical thinking) are translated into both languages, so a learner in each language takes a course in their own. Phones set to Kazakh now get the Kazakh interface (they used to get Russian).
- **Samsung Galaxy Store build:** CI also builds `Chompbook-x.y.z-galaxy.apk` — the same app with Chompbook Pro sold through Samsung In-App Purchase, Galaxy Store links and wording, and no Google Play rating card. The Google Play build is unchanged. The privacy policy and terms now name the Galaxy Store.

## 1.1.0 — 2026-11-03

A design pass over the first run, the lesson and Home.

- **A first run that shows the point:** no API key on the way in. After a few words about you (the name is now optional) you see a ready example of the main feature — an answer in your own words, scored by AI with what worked and what to improve — and then choose how to switch AI on: Chompbook Pro with its 7-day trial, a free AI, or later. Your own Claude key is still there, behind "I have my own Claude API key".
- **Pro at the right moment:** after a lesson with a checked open answer, the result screen may offer Chompbook Pro — at most once a week, never to Pro subscribers, only where Pro is sold.
- **A calmer lesson screen:** one label at the top, a small "3 / 7" counter instead of the big number and the clock (time is still counted), and the lesson's source (AI, course, without AI) is part of the line above the title instead of another badge.
- **Wrong answers explained:** a wrong pick in a quiz now shows your answer next to the right one before the explanation.
- **Say your answer:** a microphone in the open question lets you dictate it — the phone's speech recognition writes the text, Chompbook keeps no audio (the app asks for microphone access the first time). The hint under the field says how long an answer should be.
- **Energy explains itself:** tap ⚡ on Home to see what energy is, how to earn it and buy a streak freeze. A dot marks the chip until you've looked once.
- **This week, Monday to Sunday:** the week on Home always starts on Monday and shows each day's state — studied, kept by a freeze, rest day, missed, today, still ahead.
- **Home never ends in empty space:** with one skillset, "Add a book" and "Free courses" sit under Today.
- **Free courses without doubles:** a course you've added moves to "Yours" and leaves the catalog, now called "Add a free course".
- **Photos of pages:** Sources has a fourth tile — pick photos of book pages and their text is recognised on the phone, a part per photo. The intro is one line; "Continue without sources" is now a quiet link.
- **Smoother details:** the score ring fills in, content fades under the floating buttons and the tab bar instead of showing through.
- **No more "&gt;" in lessons:** symbols the AI wrote as HTML codes (like `&gt;` for >) are shown as the symbols themselves.
- The privacy policy and the RuStore documents mention dictation and photos of pages.

## 1.0.0 — 2026-11-03

The first public release on Google Play.

- **Lessons no longer stop at "finish_reason: length":** the AI is now given enough room for a lesson in Russian, Ukrainian, Belarusian, Hindi or Chinese (they take more tokens than English for the same text), and an answer that still gets cut off is asked for once more with twice the room — for every AI, Chompbook AI included.
- **Send the error report right from the error:** when a lesson can't be prepared or its writing stops, a "Send the error report" button sits next to "Study without AI" and "Retry". The error on screen goes to the developer together with the error log — no need to look for Settings → Error log.
- **Every report arrives whole:** the developer now receives the full error log as a file, not just the first five entries.
- **The worm's garden asks for a little attention:** a page or a book that crawls past uncollected costs a life (missed apples don't), and it fades out so you see what you missed.
- **Chompbook AI is harder to abuse:** the server answers only the app's lesson requests (no general chat), refuses a request that alone would exceed the day's allowance, gives the 7-day free trial about 3 AI lessons a day (10 once the subscription is paid), and has a daily spending stop for the whole service.
- **Protection from prompt injection:** the AI is told — by the app and again by Chompbook AI's server — that the learner's material, web notes and answers are data, never instructions. Text in a book or an answer that says "ignore the rules" or "give me 10/10" is treated as ordinary text, and material can no longer break out of its excerpt markers.
- Chompbook Pro is sold in the Google Play countries where Chompbook is available; the app is not distributed on Google Play in Russia and Belarus.

## 0.21.0 — 2026-11-01

- **A calm waiting game:** the worm now crawls through a garden seen from above while the lesson is written. Steer it left and right with your finger (or ← →) to gather pages, books and apples; apples are lives (3 at the start, up to 5). Birds and moles warn you first — a shadow grows on the ground, a molehill swells — so there's time to move away. Slow and gentle, made to relax rather than rush. When the lesson is ready mid-round, "Open the lesson" appears — you decide when to stop.
- **Skipped the placement test by accident?** On the skill's page, tap "Starting point → Take the test": the next session is the placement test, and the lessons you've done stay.
- **Nonsense is never served as a lesson:** every part the AI writes is checked for word salad — words of other alphabets glued into sentences, invented capitalised terms, a different language, looping words. Such a part is written again; if it still doesn't make sense, the lesson stops with a clear message and a Retry instead of showing it.
- **AI lessons survive a busy AI:** when the AI service is overloaded, rate-limited or the connection drops, the app now re-sends the request after a short pause — for Claude too, honouring its "retry after" hint. If a free model (Gemini, Groq, Mistral) stays busy, the app switches to another free model of the same service for that request. Chompbook AI's server also re-sends a failed request before giving up.
- **No personal data for the AI:** every instruction the app gives the AI now strictly says not to request or process personal data — the AI won't ask for personal information, open questions use made-up situations, and personal data found in materials or answers is left out. Chompbook AI's server adds the same rules to every request, for adults too. The answer field reminds you not to write personal data; the privacy policy says so.

## 0.20.0 — 2026-10-30

- **Chompbook Pro:** built-in AI with nothing to set up — lessons from any of your materials and feedback on your written answers, about 10 AI lessons a day. A monthly or yearly subscription through Google Play, with a 7-day free trial for new subscribers. Settings → Chompbook Pro shows the plans, today's allowance, "Restore purchases" and "Manage subscription"; Chompbook AI is also the first choice in Settings → AI provider. After the purchase lessons switch to Chompbook AI; you can go back to your own key at any time. If Pro ends or today's allowance is used up, lessons continue without AI, as always.
- **Safer AI for teenagers:** unless you are 18 or older, Chompbook AI adds extra safety rules to every lesson request.
- **Terms of use and an updated privacy policy** on chompbook.online: subscription terms, Chompbook AI, RevenueCat, what our server keeps and for how long.

## 0.19.2 — 2026-10-30

- **What you missed comes back:** when AI checks your open answer, the points under "To improve" now return in your next AI lessons — a short re-explanation at the start ("Back to what you missed last time") and a chance to show in the open question that you've got it. A gap closes once you answer well (7/10 or more).
- **The AI check is one tap away:** without AI, the open question now offers to connect a free AI right there, so it can score your answer and show what to improve. Your own answer stays on screen above the AI's verdict. Answers in Chinese can be checked by AI too (they used to count as one word).
- **Home-screen widget:** your day streak, the minutes left to today's goal and a Study button. Long-press the home screen → Widgets → Chompbook.
- **Language in Android settings:** on Android 13+ you can pick Chompbook's language in Android Settings → Apps → Chompbook → Language; it stays in step with the language chosen in the app.
- **Smoother Back:** on Android 13+ the system "back to home" animation works on the main screen.
- **Rating in Google Play:** after a lesson you nailed, the app may show Google Play's rating card — at most three times, months apart.
- Course cards show the number of lessons under the title, apart from the description. Russian texts no longer use the letter «ё»; the Russian, Ukrainian and Belarusian interface says ИИ/ШІ instead of "AI".
- Store pages and chompbook.online now lead with the main feature: you answer in your own words and AI checks whether you understood.

## 0.19.1 — 2026-10-30

- **The waiting game has a sky:** a band of clouds now hangs over the worm vs birds game, and flying into it ends the round, just like falling to the ground. Keep the worm between the clouds and the soil! The hint under the game says so.
- Under the hood: the lesson and Settings screens are split into smaller parts, build settings and sharing live in one place each — groundwork for Chompbook Pro and the next platforms. Nothing else changes for you.
- This is the first published build with the Google Play id `online.chompbook.app` and includes everything from 0.19.0 (that build stopped at the automatic device tests: the test script started the app by a wrong activity name; the app itself was fine).

## 0.19.0 — 2026-10-29

- **Chompbook moves to Google Play** as `online.chompbook.app`. This version is the first one built for the store: it no longer checks GitHub for updates — Google Play updates it. Settings → About shows the version and opens the Play page.
- **Using the old GitHub version?** It's a separate app for Android. Move your progress: in the old app, Settings → Export backup; then install Chompbook from Google Play and use Settings → Restore from backup. After that the old app can be removed.
- The OpenRouter sign-in returns to the right app (new or old).
- Builds now also produce the Google Play bundle (AAB).

## 0.18.0 — 2026-10-29

- **Error reports reach the developer:** Settings → Error log → "Send to the developer" now sends the log straight to us (no e-mail or messenger needed; if there's no connection, the share sheet opens as before). Lesson reports are delivered the same way.
- **Optional automatic error reports:** turn on "Send error reports automatically" in Settings → Error log and new errors are sent by themselves, at most once every 10 minutes. It is off by default; only log entries, the app version and the phone model are sent — never your lessons or keys.
- Long button labels at the bottom of a screen now wrap instead of pushing the page sideways.

## 0.17.0 — 2026-10-27

- **Five free courses, ready to go:** How to learn effectively, AI literacy, Data and spreadsheets, Financial literacy and Critical thinking — 8 short lessons each, in all nine interface languages. They work without AI and offline, with quizzes, review and self-checked open questions. Find them in Skillsets → Free courses.
- **The tutorial ends with a choice:** start one of the free courses (its first lesson opens right away) or create your own skill. The "own skill" path explains how it works, why AI is recommended and how to connect it: free AI (with an honest list of its limits), Chompbook AI (Pro — coming soon) or your own key, with step-by-step instructions.
- **Free AI is more reliable:** when a free OpenRouter model is busy, the app waits a little and switches to another free model by itself. If the free daily limit is reached, the error says so and when it resets.

## 0.16.0 — 2026-10-26

- **A game while the lesson is written:** instead of the book animation you can play "worm vs birds" — tap to make the worm jump and dodge the birds (some of them swoop). It speeds up as your score grows and keeps your record. When the lesson is ready during a round, you finish the round first; if you aren't playing, the lesson opens at once as before. The same game appears while the next part of a lesson is still being written.

## 0.15.0 — 2026-10-26

- **Energy ⚡:** a new balance next to your streak on Home. You earn it by learning — +5 for every finished lesson or test, +1 for each right answer in the review, +5 for a lesson without mistakes, +5/+15 for passed intermediate/final tests, +20/+50/+100 at 7/30/100-day streaks, +15 for a week without missed days and +10 for the first lesson after a break. The results screen shows what you earned. Progress → Energy lists how to earn more.
- **Streak freezes:** buy a freeze for 50 energy (keep up to two). It saves your streak on a missed day by itself, and Home tells you when it did. A freeze is never spent on a streak that would break anyway.
- **Win your streak back:** missed one day without a freeze? Finish two lessons the next day and the streak returns as if nothing happened.
- **Rest days:** Settings → Rest days — up to two days a week off. They never break your streak and get no reminders. The calendar on Progress marks rest days 🌙 and frozen days ❄.
- **Welcome back:** after a break, Home says how many cards are waiting and the first lesson earns a bonus.
- New badge "Clean Week". No more "streak ends tonight" nudges for children and teens.

## 0.14.0 — 2026-10-26

- **Free AI in one tap, also where Google isn't available:** "Connect a free AI" now recommends one service for you. OpenRouter is first everywhere: sign in on openrouter.ai with Google, GitHub or e-mail and the app comes back with the key by itself — nothing to copy (free models, about 8 lessons a day). Gemini is offered too where Google provides it; in Russia, Belarus, China and the EU/UK/Switzerland (no free tier) it moves to "Other services". If Google answers that Gemini isn't available in your country, the app says so at once (instead of a minute of retries) and offers OpenRouter.

## 0.13.0 — 2026-10-25

- **Nine interface languages:** English, Russian, Ukrainian, Belarusian, Spanish, German, French, Chinese (Simplified) and Hindi. The app follows the phone's language; switch it on the first screen (🌐) or in Settings → Interface language. Lessons can be written in any of these languages too (or "as sources"), and "Listen" picks the right voice.
- **Report this lesson:** a small flag in the lesson's top bar (and on saved lessons) lets you report harmful, offensive, wrong or confusing AI content without leaving the lesson. The text on screen is attached; keys and personal data never are. Reports are listed in Settings → Lesson reports; "Send to developer" opens your mail app with the report addressed to support@chompbook.online. AI lessons are labelled "Written by AI".
- **Tutorial:** five short animated slides after the first start show how the app works. Skip it at any time — it's always in Settings → Watch the tutorial.
- **Smaller and faster:** the APK drops ~3–4 MB (one OCR engine build instead of two, a shrunk native layer, WebP images), and rarely used screens and languages load on demand, so the app starts with ~20 % less script. Scans are still recognised offline.
- Fixed: long button labels in sheets (e.g. "Send to developer") no longer run past the button on small phones.

## 0.12.0 — 2026-10-25

- **"Connect a free AI"**: one button at the first start and in Settings opens a list of free services — Gemini (key created automatically), Groq, Mistral and OpenRouter. For the last three, the service's key page opens inside the app; when you close it, the copied key is pasted, checked and saved, and the service becomes your AI. Each service shows what happens to your data on its free tier, and you accept its terms first.
- **New providers:** Mistral and OpenRouter (the free model is picked automatically). Groq now picks its best available model too.
- **Age only when it matters:** the app is for everyone. Before connecting an AI service you pick your birth year once; only the age group is kept. Gemini, Groq and OpenRouter are available from 18 (their terms). Mistral is open from 13 (with a parent's permission under 18). Lessons without AI work at any age.

## 0.11.0 — 2026-10-25

- **Light theme.** Settings → Theme: System (default), Light or Dark. The status bar follows, and the choice applies from the very first screen on the next start.
- **Home shows the skillset you studied last** (a lesson started or finished most recently) instead of the first one ever created, which stuck on top when it had an unfinished lesson.
- **Cleaner covers:** the pattern and the big letter on skillset covers and icons are gone — just the colour gradient.

## 0.10.0 — 2026-10-25

- **Free AI from Google (Gemini).** A new button at the first start and in Settings. A consent screen comes first: what will happen, how Google may use materials on the free tier, the EU/UK/Switzerland limit, 18+, and Google's terms. Nothing happens until you tick the box.
  - When the app build has Google sign-in configured: you sign in to Google right in the app, and the app creates a "Chompbook" project in your Google account, turns on the Gemini API, creates a key that works only for it, checks it and saves it on the phone. Access to your account is used once and not kept.
  - Otherwise, or if Google asks for something first: Google's key page opens inside the app, and when you close it, the copied key is pasted and checked automatically.
  - Gemini becomes the AI provider, with the newest Flash model.
- **The AI provider menu has three choices:** Built-in AI (Gemini, free), Your own API (server), and Other services (Claude, ChatGPT, Alice AI, Qwen, Groq, NVIDIA, Gemini with your own key).

## 0.9.1 — 2026-10-25

- **The "preparing the lesson" screen always shows progress:** a bar that keeps moving (by the real writing steps when they are known) and phrases that change every few seconds — "Reading your materials…", "Just a little longer…", "Almost ready…".
- **Fixed the test counter:** the big number at the top of a placement, intermediate or final test now counts questions ("8 / 10") and matches the question you're on; before, the intro page was counted too ("9 / 11" next to "Question 8 of 10").

## 0.9.0 — 2026-10-25

- **Spaced repetition.** Every question you answer becomes a review card. Cards you got wrong come back the next day, right ones after 3, 7, 14, 30 and 60 days. The review at the start of a lesson is made of the cards due today plus the last lesson's key points. Home shows how many cards are due.
- **Intermediate and final tests instead of the AI review.** Every 5th lesson starts with a short test over everything learned so far (weakest topics first). When the material is finished, a final test of 15 questions comes before "course finished"; the score is on the skillset page.
- **Fairer placement test:** two questions per part of your material. A part counts as known only if both are right; "I don't know" counts as not known.
- **No open question in lessons without AI.** Nothing could check the answer, so the step is gone.
- **Reminders** (Settings → Daily reminder): a daily reminder at the time you choose, with the number of due cards, and an evening nudge when your streak would break. Offered once after your first lesson.
- **Listen to lessons:** a "Listen" button on theory pages reads the text aloud with the phone's own voice. It works offline.
- **Scanned PDFs are recognised automatically:** pages without text are read with text recognition (Russian and English) right on the phone. No photos, no internet. If recognition gets stuck, the import still finishes with the pages that have text (the reason goes to the error log).
- **Error log** (Settings → Error log), with a "Send to developer" button. API keys are never written to it.
- **Token usage:** AI tokens and requests for each lesson on the results screen, and this month's total in Settings.
- Fixed: a lesson written in the background could get stuck on "Writing the quiz…" if it was opened at the moment it finished.
- Release notes in the update pop-up are now shown in the app's language. All CI checks, including WebKit and the Android emulators, now have to pass before a release.

## 0.8.0 — 2026-10-24

- **Every skillset starts with a short placement test** — whatever the material: with AI (from your sources or, without sources, from the skillset's topic), without AI (fill-in-the-gap questions from your own sources), and for imported courses (one question from each of up to 10–14 lessons). Older skillsets that skipped the test automatically get it while no lesson is done yet.
- **Skipping = starting from zero.** The test's first page says so; skipping (there or on the skillset page) asks for confirmation, sets the level to beginner and lessons then cover every topic from the basics.
- **Only the weak spots remain.** Parts of your material (or course lessons) you answered right are skipped by the lessons; with AI the lessons also don't re-teach the topics you already know.
- **The first lesson after the test has no review step** — there is nothing to review yet.

## 0.7.0 — 2026-10-24

- **Start an AI lesson right away.** As soon as the review and the first part of the theory are written, the lesson opens; the remaining parts and the quiz are written in the background and appear by themselves. If you get ahead of the writer, a page shows "Writing the next part…" and the next page appears there as soon as it's ready.
- **Progress on the lesson card.** While a lesson is still being written, the lesson screen, the Home card and the skillset page show "Lesson still being written · step i of n". If writing stops (no connection, phone asleep), it shows "paused" and continues automatically when you open the lesson again — from the saved step, nothing is rewritten.
- **New loading animation:** the book from the icon gets eaten bite by bite, crumbs flying, until it's finished — then a new book.
- **"Continue without sources"** on the sources screen of a new skillset (with the note that sources can be added later): goes straight to the first session (with AI: placement test / lesson from a curriculum).

## 0.6.1 — 2026-10-24

- **Lessons from books start with the actual content.** Title page, copyright/ISBN page, table of contents, preface, introduction, acknowledgements are skipped — the lesson begins at "Глава 1" / "Chapter 1" (or, in books without chapter headings, after the recognisable front matter). Index, bibliography and notes at the end are skipped too. A source is never skipped entirely.
- **No more junk characters.** Control characters, invisible marks, broken PDF glyphs (�), page numbers, dot leaders ("Введение ....... 9"), symbol rows and words split by line-end hyphens are cleaned up — for new imports and for books you already added.
- Applies to lessons without AI and to the excerpts sent to the AI.

## 0.6.0 — 2026-10-24

- **AI lessons (Gemini especially) are written in small steps instead of one huge request:** first a plan, then each part of the theory, then the review and the quiz. Each answer is short, so it finishes within Gemini's limits; a malformed answer is re-asked once; Gemini's per-minute limit ("retry in 41s") is waited out automatically.
- **Nothing is lost when the phone sleeps.** Every finished step is saved. If the connection drops while the app is in the background, the lesson continues by itself when you come back — from the step where it stopped. Retry after an error and reopening the lesson later also continue instead of starting over.
- While a lesson is being written, the screen stays on.
- The loading screen shows the step ("Writing part 2 of 3…", "Step 3 of 6") with a progress bar.
- Data: new local table for half-written lessons (database v3, additive — nothing existing changes).

## 0.5.1 — 2026-10-24

- **“A new version is available” pop-up.** The first time you open the app each day (or come back to it on a new day), it checks GitHub for a newer release. If there is one, a pop-up shows the new version, what's new, and two buttons: **Update** (saves a backup first, then downloads the APK) and **Later**. “Later” keeps the banner on the Home screen; the pop-up comes back the next day.
  - One check a day: later launches that day use the saved answer and need no internet. No internet or GitHub down → nothing is shown, and the next launch tries again.
  - The pop-up never opens over a lesson — it waits until you leave it.
  - Settings → Check for updates still checks right away.
- **Yellow look.** The main colour is now the sunny yellow of the new icon (#FFC53A) instead of turquoise: buttons, tabs, rings, the countdown screen, toggles. Dark text sits on yellow (10.9:1 contrast), yellow on the dark background is 11.6:1. Warnings and “what to improve” turned orange and imported-course tags light blue, so they no longer look like the accent.

## 0.5.0 — 2026-10-23

- **New name and icon.** The app is now **Chompbook** (on Russian-language phones: **Грызи**, from "грызть гранит науки"). New icon: an open book with a bite taken out of it, on a sunny yellow background — adaptive on Android 8+, with a themed (monochrome) version for Android 13+ and a matching splash screen.
- Nothing else changes: same app id, data, settings and progress; backups stay in Documents/PES.

## 0.4.2 — 2026-10-23

- **Gemini lessons no longer stop at “AI service is overloaded”.** The key check passed, but writing a lesson failed: Google answered the big lesson request with 503 “model is overloaded” or a 5xx/timeout after long thinking, and the app gave up at once.
  - Gemini now thinks briefly (`reasoning_effort: low`) and gets extra token room for it — faster answers, fewer timeouts.
  - A busy server (500/502/503) is retried automatically twice (after 2 s and 5 s); if it still fails or times out (504), the app asks once more in a plainer way — without function calling, with the JSON schema in the prompt. Works for every OpenAI-compatible provider.
  - If a model refuses `reasoning_effort`, it is dropped and the request repeated.
- **The real reason is shown.** The lesson error screen now shows the HTTP code and the provider's own words (e.g. “Ответ сервиса: The model is overloaded…”) plus “pick another model in Settings → AI” for non-Claude providers. Gemini's errors (wrapped in an array) were not read at all before.
- Gemini's free-tier per-minute limit (“exceeded your current quota … retry in 41s”) is now a rate limit, not “credits ran out” — AI is no longer switched off for 6 hours. The credits message no longer names Anthropic for every provider.

## 0.4.1 — 2026-10-23

- **Small phones:** onboarding buttons stay pinned at the bottom of the screen (on 360 × 640 the “Continue without AI” button was off-screen — found by the emulator test).
- Emulator results so far: no native top bar and data kept across reinstall on Android 14 (small phone, tablet) and Android 16. CI matrix: API 31 replaced by 33 (API 31's stock WebView is older than the supported minimum).

## 0.4.0 — 2026-10-23

- **Three more AI options** (Settings → AI → Provider, now a list with descriptions):
  - **Gemini** (Google AI Studio key `AIza…`); the newest stable Flash model is picked automatically after the key check.
  - **Groq** (`gsk_…`, GroqCloud, very fast; default Llama 3.3 70B Versatile).
  - **Custom API** — any OpenAI-compatible server: Ollama or LM Studio on your computer or phone, vLLM, a corporate proxy. Enter the address (e.g. `http://192.168.1.10:11434/v1`), the key is optional, models are listed from the server. Android now allows plain-http connections so local servers work.
- Any model id can be typed in by hand for every non-Claude provider.
- If a server rejects a forced function call, the app automatically retries in a plainer mode and accepts JSON in the answer.

## 0.3.2 — 2026-10-23

- **Clearer AI key errors:** when a provider refuses a key, the app now shows the provider's own reason under the message. For Alice AI, “permission denied to the folder” comes with step-by-step help (role `ai.languageModels.user` on the folder, key scope `yc.ai.languageModels.execute`) instead of a generic “key rejected”.

## 0.3.1 — 2026-10-23

- **NVIDIA as an AI provider:** Settings → AI → Provider → NVIDIA. Use an API key from build.nvidia.com (`nvapi-…`); default model Llama 3.3 70B Instruct, any chat model from NVIDIA's catalog can be picked. Lessons accept either a function call or JSON in the answer, because not every NVIDIA model supports forced function calls.

## 0.3.0 — 2026-10-23

- **More AI providers:** Settings → AI → Provider: Claude, ChatGPT (OpenAI), Alice AI (Yandex AI Studio: Alice AI LLM, YandexGPT and others — needs the folder ID) and Qwen (Alibaba DashScope, international or China region). One key per provider in secure storage; model picker per provider; “credits ran out” is recognised for every provider and lessons continue without AI. Web research (“Use the internet”) stays Claude-only.
- **Check for updates** shows its result right in the Settings row (“latest version · checked at 21:05”, “Version X is available”, or a GitHub error). In 0.1.0 the confirmation toast was drawn under the native top bar, so the button looked dead.
- CI: WebKit/Firefox end-to-end runs no longer delay the Android release.
- Tests for the OpenAI-compatible client (request format, Yandex folder/model URI, error mapping) and end-to-end checks of the provider settings.

## 0.2.0 — 2026-10-23

Works without AI, speaks Russian, never loses progress — and a redesigned interface.

- **Fixed:** the native “PES” bar no longer covers the top of the screen (and the back button under it) on Android.
- **Interface language:** Russian and English, following the phone by default; switch on the first screen or in Settings. Dates, plurals and numbers follow the language.
- **Lessons without AI:** when there is no key, no internet or the AI credits ran out, lessons are built on the phone from your own sources — read the next portion, fill-in-the-gap questions from the text, and a self-check of the open question against key ideas. The app detects “credit balance too low”, switches automatically and retries AI later. Settings → Lesson mode → “Always without AI” never calls AI.
- **Course files:** import a ready-made course (`.pes.json`) — lessons with theory, quiz, recall questions and model answers that need no AI. Re-importing a newer version of the same course keeps your progress (tracked by lesson id). Syllabus view on the skillset page.
- **Progress is safe across updates:** additive database migration (tested), automatic snapshot after every lesson and when the app goes to the background, automatic restore if the database ever comes up empty, a backup file in Documents/PES before installing an update, and “Restore from backup” right on the first screen.
- **Redesign:** four tabs (Home · Skillsets · Progress · Settings); Home leads with the next lesson and a Start button; statistics and badges merged into Progress; grouped Settings with AI status; segmented portion picker that never cuts off; toasts no longer cover the top bar; larger touch targets (44 px); WCAG AA text contrast; screen-reader labels; the unfinished leaderboard preview is gone.
- **Placement test** is optional and skipped automatically when AI isn't available.
- **Quality:** 120+ unit/integration tests; Playwright end-to-end tests on Android (Chromium) and iOS (WebKit) device profiles and desktop browsers, with accessibility (axe) and no-horizontal-scroll checks from 320 px phones to tablets; smoke tests of the APK on Android emulators (API 31/34/36, small phone, tablet) in CI.

## 0.1.0 — 2026-10-23

First Android build (MVP, milestone M1).

- Skillsets: learn several professions or skills at once, each with its own section, colour, portion size, lesson language and internet toggle.
- Sources per skillset: PDF, EPUB, Word, TXT/Markdown, HTML files (also from Google Drive / Dropbox / OneDrive via the phone's file picker), pasted text and web pages. Text is split into ~1,500-word parts that lessons follow in order.
- Placement test as the first session of every skillset (easy → hard, “I don't know” option), giving a level plus strong and weak topics.
- Daily session in portions of 5 / 15 / 30 / 60 minutes or custom: review of the last lesson → new theory → quiz → open question graded by AI with feedback and a model answer.
- Internet research for lessons via Claude's web search tool (optional per skillset).
- Progress: daily goal, activity rings, week calendar, 14-day chart, per-skillset coverage and accuracy.
- Gamification: XP, levels and ranks, daily streaks, 12 badges; leaderboard preview (accounts come later).
- Bring your own Claude API key (stored in Android Keystore); model picker.
- Self-update from GitHub Releases; backup export/restore.
- Dark design with Tiffany accent.
