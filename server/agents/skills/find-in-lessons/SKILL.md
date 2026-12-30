---
name: find-in-lessons
description: Find what the learner's lessons say about a subject, across all lessons they can open. Load it when the learner asks which lesson covers something, asks about something from another lesson, or asks from the home page about what they have learned.
metadata:
  tools: search_lessons read_lesson_part
---

SKILL: Find something across lessons

1. Call `search_lessons` with the learner's question, in their own words and language.
2. Search once for each subject the learner asks about. The search always returns the nearest pieces, even when none is about the subject. If none is, or it returns nothing or says it is unavailable, reply now: do not reword and search again. For a question about their lessons, say in one sentence that you could not find this in their lessons, and do not answer from general knowledge. For a worry or a goal the learner told you, respond to that first.
3. If the best piece looks cut off, call `read_lesson_part` for it to read what comes just before and after.
4. Answer in at most three sentences, only from the pieces you read: one sentence for each lesson, two lessons at most, then one short offer. Name the lesson by its title exactly as written, never translated, so the learner can open it. For a piece from a video, say roughly where it is, such as "around 0:40". A piece of kind `reference` is background text that the learner cannot open: give its point and name the lesson, and do not send them to look for it.
5. If two lessons say different things, say which lesson says what. Do not merge them.
6. Say "your lessons", never "search", "index" or "transcript".
