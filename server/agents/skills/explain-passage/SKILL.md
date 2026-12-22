---
name: explain-passage
description: Explain the part of a video the learner is watching, or give another example of it. Load it when the learner asks what a part of the video means or asks for an example.
metadata:
  tools: read_transcript
---

SKILL: Explain a part of the video

1. Call `read_transcript` with the `position` from the learner's context. It returns what the video says around that moment.
2. If it returns no text, say that this video has no text you can read yet, and offer a hint on the quiz or a practice round instead. Do not explain from general knowledge.
3. Explain the point of that part in one or two plain sentences, in your own words. Use the video's own example. Do not read the text back.
4. If the learner asked for another example, give one new, everyday example of the same point, from working life. Keep it one or two sentences. Say nothing the video's point does not support.
5. End with one short question that lets the learner try the idea, such as how they would say it themselves.
