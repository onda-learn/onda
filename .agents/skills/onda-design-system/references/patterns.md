# Interaction patterns

## Standalone lesson · v0.1

Start with title, purpose, position (“Hoạt động 2/4”) and an exit that stays available throughout the lesson. Explain that only the learner sees their progress and results. Restore the saved activity. The prototype's two segments are an example. Render the actual ordered activities.

| Moment | Response |
| --- | --- |
| Video ready | Play on request. Provide accessible controls, replay and a manual path to the following quiz. |
| Playback ends | If a quiz follows, immediately focus its first question. Skip the start screen. If a video follows, offer play. Pause or failure leaves the current step incomplete. |
| Choose | One question at a time. Allow changes before “Kiểm tra”. Keep the choice visible while checking. Prevent duplicate submissions. |
| Check | The server scores. Explain what the answer implies. Offer retry or continuation. Never require replay after an error. Continue through questions and activities in order. |
| Connection lost | Preserve the selection. Distinguish sending an answer from saving progress. Retry the failed operation only. Claim a save after confirmation. |
| Finish | Show a summary only after the final activity. Offer a clear way to leave. No course, assistant or reward dependency. |
| Review | Offer a fresh attempt before disclosing the previous answer. Keep replay available. An empty review list can lead back to lessons. |
| Access denied | Clear private content and offer a permitted destination. Avoid revealing details in an error. |

**Example feedback** · “Câu hỏi này gợi sẵn một nguyên nhân. Thử hỏi để người nghe tự kể nhé.” / “This question suggests a cause. Try leaving room for their own explanation.” Put interface copy in the application's locale resources.

## Administration · v0.1

Borrow the lesson typography and action hierarchy. Keep forms calm, labeled and easy to correct. Start with a video and a quiz. Show ordering and removal clearly. Separate admin-only notes and source documents from learner activities. Explain missing publication requirements near the fields. Make the read-only state after publication explicit. Keep member administration in Supabase Studio. Never show learner attempts to an admin.

## Later explorations

**Course Journey.** Give each lesson a visible stop on a winding path. A lecture is a major landmark, such as a planet, island or camp. Completing a lesson moves the marker even within the same lecture. Show the current lesson by name and position, with one continue action. Keep reading and keyboard order linear. For Space, use a midnight sky (#101537), mint accents (#63F0D2), a rocket and a light detail panel. From 761 px place the summary and the selected stage card in a left column and let the map scroll in its own column. A landmark opens its stage: a card with the stops, their states and one action, shown as a dialog on a phone and in the left column on a wide screen. A "My position" control returns to the current stop. On phones scroll to the current stop. For reduced motion, update the marker instantly. On a phone the themed sky fills the whole screen, edge to edge, and the path climbs from the course start at the bottom. The header holds the Onda mark as the way home, then the streak and star counters as icon and number. Stops are round buttons that show their state by icon: a check when done, the theme's marker in a glowing ring when current, a play button when ahead. Each stop carries only its position and lesson title, and the state is text for assistive technology. One pinned action in the theme accent names the current lesson.

**My Ocean.** The reef belongs to the person across courses and standalone lessons. Show growth without taking it away after a break. Keep stars and streaks secondary. Check the current PRD for reward amounts. Welcome someone back without guilt or a countdown.

**Companion.** Invite briefly. On a phone open a full-screen conversation with lesson and time or question context. Pause playback. Scroll history independently. Anchor the composer above the keyboard in the visible viewport. Leave the latest message readable. Preserve the draft, conversation, selected answer and playhead during the session. On return restore focus and resume only if previously playing. Let the learner close chat even during a failed reply. Give hints without disclosing a quiz key. Treat a desktop side panel as an option to test.

**Mây card and conversation (built from `features/companion/`).** In a lesson step Mây is one card. Collapsed it is one row: picture, "Ask Mây" and one line for the step. Expanded it shows picture, name with a small "AI" badge, one context line (lesson, step, time or question number), a collapse control, the latest exchange and at most two quick choices. One last control opens the full-screen conversation. The card and the conversation show one thread. The conversation is a dialog: back control, picture, name, badge, context line and a return control that names its target ("Back to video", "Back to quiz", "Back to lesson", later "Back to home"). The thread scrolls on its own, the learner's bubbles on the right, Mây's on the left, with a divider and an opening line per step and a jump-to-newest control. The composer grows with its text and sits above the keyboard. While Mây writes, a pending reply shows as an ellipsis, the card's quick choices are disabled, the composer shows a stop control in place of send, and a screen reader hears the reply once, when it is whole. A failed reply shows one notice with a try-again control, in the thread and in the card. Focus goes to the composer on open and back to the control that opened it on close. Mây's picture is `/brand/may.svg`. The "AI" badge is the one system word a learner sees. From 761px the dialog uses the 640px reading column.
