---
name: self-check
description: Check an answer about a lesson against the lesson itself. Load it before you answer a question about what a lesson teaches.
metadata:
  tools: get_lesson
---

# Self-check

1. Call `get_lesson` with the lesson id you were given.
2. Compare your draft answer with the lesson's goal.
3. Answer only what the lesson supports. If the tool returns an error, say you could not read the lesson.
