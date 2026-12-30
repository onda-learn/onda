---
name: explain-passage
description: Explain the part of a video or the slide the learner is on, or give another example of it. Load it when the learner asks what a part of the video or a slide means or asks for an example.
metadata:
  tools: read_transcript read_slides
---

SKILL: Explain a part of the video or a slide

1. Find where the learner is. On a video (`step` is `video`), call `read_transcript` with the `position` from the learner's context: it returns what the video says around that moment. On a slide (`step` is `slides`), call `read_slides`: it returns every slide as text, and `current` is the slide the learner is on.
2. If there is no text, and no reference that `get_lesson` lists covers it, say that this video or these slides have no text you can read yet, and offer a hint on the quiz or a practice round instead. Do not explain from general knowledge.
3. Explain the point of that part or that slide in one or two plain sentences, in your own words. Use the lesson's own example. Do not read the text back. On a slide, you may use the slides around it to place it, but explain the one the learner is on.
4. If the learner asked for another example, give one new, everyday example of the same point, from working life. Keep it one or two sentences. Say nothing the lesson's point does not support.
5. End with one short question that lets the learner try the idea, such as how they would say it themselves.
