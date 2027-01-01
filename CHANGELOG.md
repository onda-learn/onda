# Changelog

## 0.22.0

- People is new in the main navigation. It lists every active member with their avatar, their name and up to 16 of their newest opened treasures. The largest collection comes first. Onda shows no rank and no number.
- A member can open another member's reef and see all their opened treasures.
- Stars, streaks, unopened chests, dates, lesson names, course names and answers stay private. An admin sees no more than any other member.
- People takes the place of Review in the main navigation. The home page now always links to Review.

### Upgrade notes

**Tell your members before you upgrade.** Every active member appears in People, under their nickname or else their display name. Their reef and opened treasures become visible to all other active members. No setting turns this off.

The reference of the starter lesson "What is Onda?" said that only the learner sees My Ocean. Mây answers from it. The new text is correct, but an upgrade does not change a course that is already loaded. Correct that reference by hand.

One database migration is new. It adds two functions and changes no stored data. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.22.0/docs/operator-guide/upgrade-onda.md) apply it. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.22.0/docs/operator-guide/run-onda-on-vercel.md#upgrade). No setting is new.

The command-line tool has no new command. The tool of 0.21.0 still works with this release.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.21.0

- An admin manages any course as its owner does: its content, cover, quiz, members and publication. The owner stays the owner.
- When the owner of a course has left Onda, an admin can keep the course going.
- `onda lesson remove` removes a shared or published lesson. An author removes their own shared lesson, and an admin removes anyone's.
- `onda lesson copy` starts a new draft from a shared or published lesson that the member wrote.
- An admin reviews lessons through their own agent with `onda lesson reviews`, `onda lesson approve` and `onda lesson decline`. An answer counts only for the version that the admin read.
- The skill tells an agent to ask an admin before each change to someone else's course.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.21.0/docs/operator-guide/upgrade-onda.md) apply it. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.21.0/docs/operator-guide/run-onda-on-vercel.md#upgrade). No setting is new.

The command-line tool of 0.20.0 still works with this release. The new commands need the tool and the installation at 0.21.0.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.20.0

- An author can make an activity optional, by hand, with Mây or through their own agent. A learner finishes the lesson without it.
- A video counts as complete at 90% of its length. A quiz counts as complete on right answers only, with no limit on retries. Activities completed before stay complete.
- When something is left to finish, the lesson's button names it.
- A lesson and its summary lead back to the course that holds it.
- A wrong answer to an optional quiz enters the daily review, even after the lesson is finished.
- The Lessons tab and Explore load page by page and search on the server. The course review queue and My courses are paged too.
- Large installations read lessons and courses faster.
- Stopping Mây's reply now works when tapped right after sending.
- Course covers show at 16:9.
- The starter lessons carry references for Mây.
- `onda lesson save` takes `optional` on an activity.

### Upgrade notes

Four database migrations are new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.20.0/docs/operator-guide/upgrade-onda.md) apply them. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.20.0/docs/operator-guide/run-onda-on-vercel.md#upgrade). No setting is new.

The command-line tool of 0.19.0 still works with this release. Optional activities need the installation at 0.20.0.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.19.0

- An author can add up to 5 references to a draft lesson: background text that the video and the slides leave out. Mây reads them to answer learners who can open the lesson.
- A reference is typed text, or the text of a PDF, DOCX, Markdown or text file of at most 4 MB. The author checks the text before saving. Onda keeps no file.
- Notes stay private to the author and the admins.
- An admin sees the references when they review a lesson. Search finds a published lesson by the text of its references.
- `onda lesson save` takes `references`, and `{"$file": "background.pdf"}` also reads a PDF or a DOCX. The skill tells an agent how to use them.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.19.0/docs/operator-guide/upgrade-onda.md) apply it. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.19.0/docs/operator-guide/run-onda-on-vercel.md#upgrade). No setting is new.

The command-line tool of 0.18.0 still works with this release. References need the tool and the installation at 0.19.0.

One server process reads two PDF or DOCX files at once. A third is refused, and its author can send it again.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.18.0

- The choices of each quiz question come in random order, in lessons and course quizzes.
- A wrong answer gets a soft sound and a small shake.
- A learner who finishes a course is led to its chest. A course with a quiz leads there after the last question.
- One tap opens a chest.
- The home page offers unopened chests until the learner opens them.

### Upgrade notes

No database migration and no setting is new. Follow the [upgrade steps](https://github.com/onda-learn/onda/blob/v0.18.0/docs/operator-guide/upgrade-onda.md). On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.18.0/docs/operator-guide/run-onda-on-vercel.md#upgrade).

The command-line tool of 0.17.0 still works with this release.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.17.0

- An author can update a lesson that they shared or published. The link and the places in courses stay, and the lesson gets the next version number.
- "Update lesson" in My lessons opens a draft with the current content. Learners see the current version until the update takes effect.
- A member's update of a published lesson waits for an admin. An update of a lesson that nobody approved yet, or an admin's own update, takes effect at once.
- A member who finished the lesson stays finished. Onda records the version they learned and says when the lesson changed.
- A member who is under way continues in the new version. Steps and questions that did not change still count.
- The number of questions that a quiz asks can change in an update.
- A finished lesson opens at its first step, and its summary offers "Learn again".
- The lesson list shows more than 1,000 lessons.
- `onda lesson update <id>` opens an update from the command-line tool. The skill tells an agent how to use it.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.17.0/docs/operator-guide/upgrade-onda.md) apply it. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.17.0/docs/operator-guide/run-onda-on-vercel.md#upgrade). No setting is new.

On Vercel, an admin cannot approve or decline a lesson between the migration and the end of the deployment. Both work again after that.

"Update lesson" in My lessons needs an AI model, like the draft screen. Without one, an author updates through the command-line tool or an agent.

Members update the tool and the skill on their own computers. The [guide of the tool](https://github.com/onda-learn/onda/blob/v0.17.0/cli/README.md#update) holds the commands. The tool of 0.16.0 still works with this release. `onda lesson update` needs an installation of 0.17.0 or later.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.16.0

- The lesson summary leads to the next lesson. Home stays one tap away.
- After the last lesson of a course, the summary names the course and leads to its quiz, when the course offers one.
- The summary shows the course, its done stops and a link to its map.
- A second try on the day of completion keeps the rewards on the summary.
- The summary no longer links to "Review the question". Review stays in the main navigation.

Thanks to Nguyen Binh Son for this release.

### Upgrade notes

No migration and no setting is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.16.0/docs/operator-guide/upgrade-onda.md) move the server to this release. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.16.0/docs/operator-guide/run-onda-on-vercel.md#upgrade).

The command-line tool and the skill do not change.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.15.0

- `onda session list` names every installation that the command-line tool is connected to, with the member and the status of each.
- An agent asks which installation to use when its member is connected to several and named none.
- A connection that ended stays in that list as signed out. `onda session end --at <address>` removes it.
- With several addresses in the list, a command without `--at` is refused.

### Upgrade notes

The server does not change. No migration and no setting is new. The tool of this release also works with an installation of 0.13.0 or later.

Members update the tool and the skill on their own computers. The [guide of the tool](https://github.com/onda-learn/onda/blob/v0.15.0/cli/README.md#update) holds the commands.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.14.0

- The command-line tool opens the page that asks for the pairing code. It still shows the address and the code.
- In a terminal, `onda connect start` waits until the member confirms. The member no longer runs a second command.
- On a Mac, the app that started the tool comes back to the front after the member confirms.
- Before the member confirms, Onda names the computer that the tool runs on. Afterwards it says that the member can close the page.
- The field for the pairing code shows two groups of four letters with a dash between them, as the tool shows the code.
- A signed-out member who opens the pairing page returns to it after the sign-in. After a first sign-in, the member opens it from the profile.
- When the tool is not signed in, it says whether a code still waits and for which address.
- `npx skills add onda-learn/onda` offers only the skill for members.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.14.0/docs/operator-guide/upgrade-onda.md) apply it. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.14.0/docs/operator-guide/run-onda-on-vercel.md#upgrade). No setting is new.

Members update the tool and the skill on their own computers. The [guide of the tool](https://github.com/onda-learn/onda/blob/v0.14.0/cli/README.md#update) holds the commands. The tool of 0.13.0 still works with this release, and names no computer. The new tool also works with an installation of 0.13.0.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.13.0

- A member connects an AI agent that they run outside Onda. The agent works through a command-line tool and acts as that member. The [guide](https://github.com/onda-learn/onda/blob/v0.13.0/cli/README.md) holds the steps.
- An author's agent writes a draft lesson, adds pictures and videos, and shares it. The author decides when to share.
- An author's agent uploads a private video, up to 500 MB. The operator no longer adds it by hand.
- An owner builds, arranges and publishes a course through their agent, with a cover and the course quiz.
- An owner finds members by name, adds and removes them, and asks to open a course to everyone, all through their agent.
- An admin approves or declines a request to open a course, features a course, and disables or enables one through their agent.
- The screens that take a code show one slot for each character.

### Upgrade notes

This release has new database migrations. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.13.0/docs/operator-guide/upgrade-onda.md) apply them. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.13.0/docs/operator-guide/run-onda-on-vercel.md#upgrade).

On your own server, check that the proxy writes the caller's address as the last entry of `X-Forwarded-For`, and that port 3000 is closed to the internet. The [installation page](https://github.com/onda-learn/onda/blob/v0.13.0/docs/operator-guide/install-onda.md#prerequisites) says why.

Raise the file size limit of Supabase Storage, which starts at 50 MB. Step 7 of the [installation page](https://github.com/onda-learn/onda/blob/v0.13.0/docs/operator-guide/install-onda.md#flow) says how. Without it, Onda refuses larger videos. No setting of Onda is new.

The page with database edits for courses is gone, because owners and admins manage courses through their agents. An admin can feature, disable, enable or delete a course without an active owner. Nobody can change its content, cover or members, or publish it.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.12.0

- Mây looks up how Onda works for each new question. Before, it could repeat an answer from before an upgrade.
- Mây reads a lesson, a draft or the learner's progress again for each new message. Before, it could answer from what it read earlier in the conversation.
- Mây follows up to about 32,000 characters of a conversation. Before, it followed the last 20 messages.
- Mây searches the learner's lessons once for a question. Before, it could search again and again and then send no reply.
- Mây replies from what it has read when it runs out of steps. Before, the learner got no reply.
- A person with a company email signs up without an invitation. The operator lists the accepted email domains. Sign-up stays closed until the list holds a domain.
- A visitor switches between Vietnamese and English on the sign-in, sign-up and first-run pages.
- A member types a new password twice.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.12.0/docs/operator-guide/upgrade-onda.md) apply it. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.12.0/docs/operator-guide/run-onda-on-vercel.md#upgrade).

Copy the Invite email template and its subject to Supabase Auth again, as [Email links](https://github.com/onda-learn/onda/blob/v0.12.0/CONTRIBUTING.md#email-links) describes. With the old template, a person who signs up reads an invitation from Mây.

To open sign-up, [add a domain](https://github.com/onda-learn/onda/blob/v0.12.0/docs/operator-guide/manage-accounts.md#open-or-close-sign-up). No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.11.0

- A learner earns a treasure for every course they finish. There are 36 to collect. Courses finished before the upgrade count too.
- The learner opens the chest from the lesson summary, the course map or My Ocean. It opens with confetti and a cheer.
- The 20 treasures opened last lie on the reef floor. My Ocean lists every treasure and unopened chest.
- On Vercel, the upgrade script shows who wrote its commit before it changes the database. Vercel can refuse to deploy a commit from an author outside the team.
- Commands and manual database steps moved to a new [operator guide](https://github.com/onda-learn/onda/blob/v0.11.0/docs/operator-guide/README.md).

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.11.0/docs/operator-guide/upgrade-onda.md) apply it. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.11.0/docs/operator-guide/run-onda-on-vercel.md#upgrade).

No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.10.0

- Mây can say why the author built Onda, what the author believes about learning and why Onda is designed the way it is.
- A quiz asks a set number of its questions, drawn at random in random order. The author sets the number in the draft or asks Mây to. The default is 1, also for lessons published before.
- The course quiz takes the same number of questions from every quiz of the course.
- A quiz is complete when the learner has answered as many different questions as it asks. Daily review adds only questions the learner has answered.
- A right answer brings a short burst of confetti and three soft notes. Confetti stays off for a learner who asks for reduced motion.
- On phones, the Onda mark leads home, Mây is easier to tap in the greeting, and less space is empty at the top.
- "Continue" in a quiz always opens the next question. Before, a slow connection could bring the same question back.
- A quiz the learner finished no longer opens again after a video they had skipped.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.10.0/docs/workflows/upgrade-onda.md) apply it. On Vercel, use the [upgrade script](https://github.com/onda-learn/onda/blob/v0.10.0/docs/workflows/run-onda-on-vercel.md#upgrade).

- Every quiz now asks one question, also in lessons published before and in the starter course. A published lesson cannot change. To ask more, its author copies the lesson, sets the number in the draft and shares the copy.
- Questions already in a learner's daily review stay there.

No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.9.0

- An operator who runs Onda on Vercel can upgrade with one script. It backs up the database, brings it to the release, merges the release and waits until the new version answers. It stops at the first failure.

### Upgrade notes

This release has no database migration and no new setting.

- On Vercel, the [upgrade steps](https://github.com/onda-learn/onda/blob/v0.9.0/docs/workflows/run-onda-on-vercel.md#upgrade) use the script. It needs Git 2.38 or later, Docker and Node.js on your computer.
- The script backs up the database only. Back up the storage files yourself.
- The script has not yet run on a real Vercel project.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.8.0

- A video, a slide deck or a quiz in a lesson can have a title and a short description. The author writes them or asks Mây to. Learners and reviewing admins see them.
- Mây sees every part of a lesson and can read any of them at the summary. Before, it could run out of steps there and not answer.
- An admin can feature a course. Home offers up to eight featured courses that the learner has yet to start, and Explore lists them first. Onda has no screen for the mark yet.
- A course's owner can choose one of 24 cover illustrations.
- A new starter course is featured, has a cover, and names each video and quiz.
- Sign-in and each member's profile link to Onda's website.
- A suspended or removed member reads that their access to Onda ended. Before, they read that a lesson was unavailable.
- An admin whose right was revoked reads so on the review screen and stays signed in.
- In Vietnamese, a declined lesson reads "Bị từ chối".
- Daily review no longer says "Watch the video" for a lesson that has only slides.

### Upgrade notes

Three database migrations are new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.8.0/docs/workflows/upgrade-onda.md) apply them.

- The license is now the [Onda Community License](https://github.com/onda-learn/onda/blob/v0.8.0/LICENSE.md). Each deployment keeps at least one visible, working "Powered by Onda" link. Removing every link needs [written permission](https://github.com/onda-learn/onda/blob/v0.8.0/COMMERCIAL.md).
- A starter course that is already loaded does not change. It gets no cover, no featured mark and no titles.
- To feature a course, see [Manage a course](https://github.com/onda-learn/onda/blob/v0.8.0/docs/workflows/manage-course.md#feature-a-course).

No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.7.0

- A learner can ask Mây to question them about an idea from their lessons, so that they understand it more deeply. Mây asks one question at a time, builds each on the last answer, and closes when the learner sums the idea up. A learner who stays stuck gets the lesson's point.
- Mây can read all of the lesson's last video at the summary. Before, it could not read it there.

## 0.6.0

- A lesson's author and an admin can count the members who started and finished the lesson. A course's owner and an admin can count the same for the course. Onda has no screen for the counts yet.
- A count names no member, and Onda hides it while fewer than five members started.
- The privacy page names the counts.

## 0.5.0

- Every member can own a course: its lectures, its lessons and its members. Onda has no screen for it yet.
- A new course is for invited members. An admin opens a course to everyone when its owner asks, and can disable a published course.
- A member with a course's link can join it.
- A shared lesson opens only for members who opened its link, and for the members of a course that places it.
- Every member reads a published lesson. A course for invited members no longer hides it.
- A lesson without a video or slides, without a quiz, or with a question that has no single correct choice can no longer be shared, however the database is called.

### Upgrade notes

Three database migrations are new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.5.0/docs/workflows/upgrade-onda.md) apply them.

- A course no longer hides a published lesson. Before, a lesson was hidden from some members when every course that placed it was unpublished, or was for invited members, as a draft too. After the upgrade every member reads it. This query lists those lessons. Run it before the upgrade, and [remove](https://github.com/onda-learn/onda/blob/v0.5.0/docs/features/lesson-publication.md#removing-a-lesson) each lesson that must stay closed.

  ```sql
  select l.id, l.title
  from public.lessons l
  where l.status = 'published' and not l.is_deleted
    and exists (
      select 1 from public.lecture_lessons ll
      join public.courses c on c.id = ll.course_id
      where ll.lesson_id = l.id and not c.is_deleted
    )
    and not exists (
      select 1 from public.lecture_lessons ll
      join public.courses c on c.id = ll.course_id
      where ll.lesson_id = l.id and not c.is_deleted
        and c.status <> 'unpublished' and c.audience = 'everyone'
    );
  ```
- Existing courses keep their audience and status. Only a course's owner changes it now. A course made in Supabase Studio has no owner, and Studio still changes it: see [Manage a course](https://github.com/onda-learn/onda/blob/v0.5.0/docs/workflows/manage-course.md).
- A member who already learned a shared lesson keeps it. Any other member opens its link once to read it.

No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.4.0

- Mây writes flashcards for a draft lesson when the author asks.
- Mây keeps source text that the author pastes, as notes on the draft. A draft holds up to 3 notes.
- The author sees a draft's flashcards and notes beside the draft. The admin who reviews the lesson sees them too.
- Mây follows written guidance when it designs slides, quiz questions and flashcards.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.4.0/docs/workflows/upgrade-onda.md) apply it.

No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.3.0

- Learners who finish a course can take a quiz drawn from its lessons.
- Admins turn that quiz on or off for each course, in Supabase Studio.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.3.0/docs/workflows/upgrade-onda.md) apply it.

Every existing course gets the quiz. To leave a course without it, [turn its quiz off](https://github.com/onda-learn/onda/blob/v0.3.0/docs/workflows/manage-course.md#turn-the-course-quiz-on-or-off) after the upgrade.

No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.2.0

- Operators can send Mây's steps to an OpenTelemetry platform.
- Sign-in codes are 8 digits, up from 6.

### Upgrade notes

New optional settings: `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS` and `ONDA_TELEMETRY_CONTENT`. Unset, nothing changes.

With `ONDA_SIGN_IN=otp`, set Auth's email code length to 8 when you upgrade. A 6-digit code no longer signs anyone in. [Sign-in codes](CONTRIBUTING.md#email-links) says where.

No database migration is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.1.0

- Learners watch lessons, practice and review.
- Learners follow a video with captions in their language.
- Mây, the companion, helps learners study.
- Members share lessons.
- Operators install Onda and upgrade it.
- Operators load a starter course about Onda, in English, Vietnamese or both.

### Upgrade notes

First release. Nothing to upgrade from.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17
