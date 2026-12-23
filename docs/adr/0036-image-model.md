---
title: "ADR-0036: Generate slide images with an optional image model"
type: adr
id: ADR-0036
template: decision-record
version: 1.4.1
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-23
related: [README.md, 0003-file-storage.md, 0004-agent-runtime.md, 0006-agent-runs.md, 0008-model-classes.md, 0011-database-clients.md, 0029-worker-database-access.md, 0030-settings-in-environment.md, ../data-models/public/files.md, ../features/lesson-media.md]
tags: [ai, images, settings, storage]
---

# ADR-0036: Generate slide images with an optional image model

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-23.

It adds one setting to [ADR-0008](0008-model-classes.md) and [ADR-0030](0030-settings-in-environment.md).

## Context

An author can ask the agent for an image on a slide. A text model does not produce one.

- An organization uses its own key or a local model, and some have no image model.
- A reply never shows an image from a URL ([ADR-0004](0004-agent-runtime.md)).
- Every file sits in a private bucket behind a signed URL ([ADR-0003](0003-file-storage.md)).

## Decision drivers

1. An installation with no image model must lose nothing else.
2. A generated image must follow the same access rule as an uploaded one.
3. Cost must have a ceiling that code enforces.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **An optional `image` setting beside the classes** | Works with any OpenAI-compatible image endpoint. Off by default. | One more setting |
| A model class for images | Follows the class order | An image model is not weaker or stronger than a text model. An unset class would inherit a text model. |
| Draw every picture as SVG with a text model | No setting | A model can write a script into an SVG. Quality is poor. |

## Decision

We will add one optional setting, `image`, and generate images only inside a tool.

1. `image` names one model on the configured endpoint. It inherits from no class. With it unset, no tool that generates an image is offered to the model, and no screen offers generation.
2. The model is called from the settings module of [ADR-0008](0008-model-classes.md), through the OpenAI-compatible image endpoint (`openai-compatible:<id>`) or, for a multimodal image model, chat completions (`openai-compatible-chat:<id>`).
3. One `write` tool generates an image. The server stores the result as a file in private storage and links it to a slide of the member's own draft. The tool returns the file's id, never a URL.
4. A generated image and an uploaded image are the same kind of file. The server signs its URL for a caller who may read the lesson.
5. The prompt sent to the image model holds only text from the author's draft and request. It holds no member name and no memory.
6. The server refuses a generation beyond a daily limit for each member. The limit is a constant in code.
7. The call is recorded as a step with the image model, as any step records its model ([ADR-0008](0008-model-classes.md)). The prompt is not stored: no step holds a tool argument ([ADR-0006](0006-agent-runs.md)).
8. Every stored image is a PNG, JPEG or WebP file. The server checks the type of the bytes it stores.
9. Storing the file is a step of the service client, because only it writes `files` and calls Storage ([ADR-0003](0003-file-storage.md), [ADR-0011](0011-database-clients.md)). It writes one file row for the member of the run and one object, and reads or changes nothing else. The slide is set through the member's transaction, so RLS decides whether the draft is theirs. This is the one exception to decision 4 of [ADR-0029](0029-worker-database-access.md).

## Consequences

### Easier

- An installation adds images by setting one variable.
- Removing the setting removes the feature and breaks no lesson.

### Harder

- The worker holds the service key, which it did not need before.
- The author's text reaches a second model, which may sit with another provider.
- A generated image can show wrong or unwanted content. The author and the reviewer are the check.
- An image model on a local server can be slow. The run waits for it.

## Confirmation

- A test starts with `image` unset. The agent's tool list holds no image tool.
- A test generates an image with a stub endpoint. A file row exists, and the slide names it.
- A test generates one image more than the daily limit and is refused.
- A test stores bytes that are not an image and is refused.

## Links

- [ADR-0008: model classes](0008-model-classes.md)
- [ADR-0003: file storage](0003-file-storage.md)
- [Video and lesson sources](../features/lesson-media.md)
