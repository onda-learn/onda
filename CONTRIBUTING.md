# Contributing to Onda

Thank you for helping. Onda is in its early concept and architecture stage, so ideas and design feedback are as useful as code.

## Before you start

- **Questions and ideas:** use [Discussions](https://github.com/onda-learn/onda/discussions).
- **Bugs and concrete proposals:** open an [issue](https://github.com/onda-learn/onda/issues/new/choose).
- **Security problems:** follow [SECURITY.md](SECURITY.md). Never open a public issue.
- **Large changes:** agree on the approach in an issue first, so your work is not wasted.

## Find something to build

- Open issues labeled [`help wanted`](https://github.com/onda-learn/onda/labels/help%20wanted) are approved and unclaimed. The pinned Roadmap issue gives their order.
- Each issue links to the feature page that holds its rules.
- Comment on the issue to claim it. A maintainer assigns it to you.
- For a feature that is not listed, start a Discussion. A maintainer turns an approved idea into an issue.

## Licensing of contributions

Onda is source-available, not OSI-approved open source. It is free for internal use, and commercial use is paid. See [LICENSE.md](LICENSE.md) and [COMMERCIAL.md](COMMERCIAL.md).

Every contributor must accept the [Contributor License Agreement](CLA.md) by ticking the box in the pull request. You keep your copyright. The agreement allows your contribution to be included in paid commercial licenses.

Do not copy code from GPL or AGPL projects, such as Moodle or Canvas. Those licenses are incompatible with Onda's.

## Pull requests

Code changes reach `main` through a pull request.

1. Create a branch from `main`: in your fork, or in the repository if you are a maintainer.
2. Keep each pull request to one purpose.
3. Update the documentation your change affects. Follow the [docs rules](docs/README.md).
4. Run `pnpm format`, then the checks for what you changed. The command list is in [AGENTS.md](AGENTS.md). CI runs them all on the pull request.
5. Fill in the pull request template, including how you checked the change.
6. A maintainer reviews the pull request and merges it when CI passes. The maintainer can comment `@claude review` for an AI review. The comment does nothing for anyone else.

## Releases

1. Set the version in `package.json`, in [cli/package.json](cli/package.json) and in [deploy/vercel-worker/Dockerfile](deploy/vercel-worker/Dockerfile).
2. Add a `## X.Y.Z` section to `CHANGELOG.md` with its upgrade notes and the Supabase versions tested.
3. Merge to `main`, then push the tag `vX.Y.Z`. The release workflow checks it, publishes the image and creates the release with the command-line tool. It then writes the Homebrew formula to `onda-learn/homebrew-tap`, which needs the repository secret `HOMEBREW_TAP_TOKEN`.
4. A released migration never changes. Add a new file instead ([ADR-0037](docs/adr/0037-one-image-and-database-command.md)).

## Set up

Onda uses Next.js and Supabase ([ADR-0001](docs/adr/0001-nextjs-and-supabase.md)). You need Node.js 24, [pnpm](https://pnpm.io/installation) and Docker.

1. Clone the repository and run `pnpm install`.
2. Start the local Supabase stack with `pnpm db:start`. The first run pulls Docker images.
3. Copy `.env.example` to `.env.local`. Fill in the keys that `pnpm exec supabase status -o env` prints: `PUBLISHABLE_KEY` and `SECRET_KEY`.
4. Run `pnpm db:reset`. It applies the migrations and seeds the local accounts. Run `pnpm db:seed` alone to reset the accounts to their seeded state.
5. Run `pnpm dev` and open `http://localhost:3000`.
6. Stop the stack with `pnpm db:stop`.

To hide the bulk formatting commit from `git blame`, run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once.

### Worker

The worker is a second Node process. It runs queued jobs from a pg-boss queue in the same Postgres ([ADR-0006](docs/adr/0006-agent-runs.md)). The web app works without it.

- Start it with `pnpm worker`, beside `pnpm dev`. It reads `DATABASE_URL` from `.env.local` and logs `worker ready`.
- Stop it with Ctrl+C. It finishes the running job, within 30 seconds, and exits with code 0.
- Check that it runs with `pnpm worker:check`. It prints `worker alive` and exits 0, or prints `worker not alive` and exits 1. Heartbeats arrive every 30 seconds, so a stopped worker reads as dead after about 90 seconds.
- Start the worker once before any code enqueues a job. The worker creates the queues.
- `DATABASE_URL` must be a direct or session connection, never a transaction pooler.
- The same Docker image runs it: `docker run --env-file <file> <image> node server/worker/main.ts`. Set `DATABASE_URL` and the model variables. `docker exec <container> node server/worker/check.ts` runs the check.
- The worker runs agent runs. It needs a model setting, set in the worker's and the app's environment alike, as [Model settings](#model-settings) describes.

### Model settings

Each kind of work has a model class, and one variable maps a class to a model ([ADR-0008](docs/adr/0008-model-classes.md), [ADR-0023](docs/adr/0023-dialogue-model-class.md)). The value is `provider:model`. One provider kind exists: `openai-compatible:<model id>`. A value with another provider fails the run with `unknown_provider`.

| Variable | Class |
| --- | --- |
| `ONDA_MODEL_LIGHT` | Small, quick work |
| `ONDA_MODEL_DIALOGUE` | Conversation with a learner |
| `ONDA_MODEL_TOOL_HEAVY` | Work that chooses tools over several steps |
| `ONDA_MODEL_REASONING` | Careful judgment and long writing |

- An unset class uses the next stronger one, in the order above. `reasoning` alone serves every class.
- With none set, no model is configured. That is the default. A run is refused and every other feature works as before.
- `ONDA_MODEL_IMAGE` names the optional image model, as `openai-compatible:<model id>` (the images endpoint) or `openai-compatible-chat:<model id>` (chat completions, for multimodal image models), on the same `ONDA_MODEL_BASE_URL` and `ONDA_MODEL_API_KEY` ([ADR-0036](docs/adr/0036-image-model.md)). It stands outside the class order and inherits from no class. Unset: no image is generated, and images can still be uploaded. `scripted` returns a one-pixel PNG, in `development` and `test` only. The worker stores a generated image, so it also needs `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.
- The value `scripted` selects a model that answers from a script in the member's message. It works only when `NODE_ENV` is `development` or `test`, so start the worker with `NODE_ENV=development` to use it. Tests use it.

| Variable | Meaning |
| --- | --- |
| `ONDA_MODEL_BASE_URL` | Base URL of the OpenAI-compatible endpoint, such as `http://127.0.0.1:11434/v1`. Required for `openai-compatible`. |
| `ONDA_MODEL_API_KEY` | The endpoint's key. Optional: leave it unset for a local model. |

Set these in the worker's environment. The app needs only the class variable, so it can tell that a model is configured.

A failed call ends the run with a code and no provider text: `model_unauthorized`, `model_not_found` and `model_bad_request` are not retried; `model_rate_limited`, `model_unavailable` and `model_timeout` are retried within the job's limit. `provider_not_configured` means no base URL is set.

#### Point Onda at a local model

1. Start an OpenAI-compatible server, for example `ollama serve` after `ollama pull llama3.2`. Ollama serves `http://127.0.0.1:11434/v1`.
2. In `.env.local`, set `ONDA_MODEL_DIALOGUE=openai-compatible:llama3.2` and `ONDA_MODEL_BASE_URL=http://127.0.0.1:11434/v1`. Leave `ONDA_MODEL_API_KEY` unset.
3. Start the worker with `pnpm worker`, and start a run.

### Run the eval of Mây

The eval runs Mây's cases on a real model and prints a table of passes and failures ([the eval](docs/testing/README.md#the-eval-of-mây)).

1. Start the local stack and reset it: `pnpm db:start`, `pnpm db:reset`.
2. Put the model settings in `.env.ai.local` at the repository root: `ONDA_MODEL_BASE_URL`, `ONDA_MODEL_API_KEY`, `ONDA_MODEL_DIALOGUE` and `ONDA_MODEL_EMBEDDING`. Git ignores the file. The command loads `.env.local`, then `.env.ai.local`.
3. Stop the worker, so it does not take the eval's jobs.
4. Run `pnpm eval`. Pick cases with `--cases 4,5` and repeat each with `--repeat 3`. A case passes only when every repeat passes.

The command prints one line for each case, then each failed check with the reply, then the totals. It exits 1 when a case fails. It writes the full result to `evals/results/`, which Git ignores. With no model set it stops and runs nothing. It leaves its members and lessons behind, so use a local or a dedicated database.

### Export agent traces

The worker can send each step of an agent run to a tracing platform that takes OpenTelemetry over HTTP as JSON ([ADR-0021](docs/adr/0021-agent-telemetry.md)). Set these for the worker, then restart it.

| Variable | Meaning |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The platform's base URL. Onda adds `/v1/traces`. Unset: nothing is sent. |
| `OTEL_EXPORTER_OTLP_HEADERS` | `key=value` pairs, separated by commas. Write a space as `%20` and a comma as `%2C`. |
| `ONDA_TELEMETRY_CONTENT` | `true` also sends prompts, messages, tool arguments and results. Any other value sends none. |

- A run is one trace, and its id is the run id without dashes. The tidy-up of Mây's notes has no run, so each of its calls is a trace of its own.
- While exports fail, the worker logs `telemetry export failed` once, with the cause. It logs again only after an export has worked.
- A model call that fails stores no step, so it has no span. The run's `error_code` holds the reason.

For example, for Langfuse:

1. Copy the public and the secret key of your project, and encode them: `printf '%s' '<public key>:<secret key>' | base64 | tr -d '\n'`.
2. Set `OTEL_EXPORTER_OTLP_ENDPOINT=https://cloud.langfuse.com/api/public/otel`, or your own region or server.
3. Set `OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic%20<encoded keys>,x-langfuse-ingestion-version=4`.
4. Langfuse shows a cost only for a model name it has a price for. Add a model definition there for a name with a provider prefix, such as `anthropic/claude-sonnet-5.6`.

### Search lesson text

Mây finds lesson text by meaning and by words ([ADR-0007](docs/adr/0007-document-ingestion.md)). The text is a lesson's title and goal and each Video's transcript. Pieces of it live in `lesson_passages`.

| Variable | Meaning |
| --- | --- |
| `ONDA_MODEL_EMBEDDING` | The embedding model, as `openai-compatible:<model id>`, on the same `ONDA_MODEL_BASE_URL` and `ONDA_MODEL_API_KEY` as above. It stands outside the class order. Unset: nothing is indexed and search is unavailable. |

- The worker runs the indexing job every five minutes. It indexes each published lesson that has no pieces, or whose pieces another embedding model made. Run `pnpm index:lessons` to do the same once, with `DATABASE_URL` and the settings from `.env.local`. It exits 1 when no model is set or a lesson failed.
- Run `pnpm index:lessons` after you set the model for the first time, so lessons are searchable at once.
- A change of embedding model is handled only by indexing again. Set the new value, then let the job run or run the command. Until the job finishes, lessons not yet indexed again are missing from results, because vectors of two models are never compared.
- The search compares vectors exactly and uses no index, so any vector size works. Add an index when measurements show a need.
- Tests use a fake endpoint with vectors a test can predict. No test calls a real provider.

### Add a tool or a skill

An agent is a declaration in `server/agents/definitions.ts` ([ADR-0004](docs/adr/0004-agent-runtime.md), [ADR-0024](docs/adr/0024-agent-skills.md)). Its `allow` rule says which members may start it.

To add a tool:

1. Register it with `defineTool` in `server/agents/tools.ts`: a key, a description, a zod schema, a level (`read` or `write`), an `allow` rule and a body. A tool of level `approve` is refused until the approval flow exists.
2. Query only through the body's `db`. It runs a transaction as the member, so RLS filters every row. Never import a privileged client.
3. Throw `ToolError(code, text)` for a refusal the model should read. Any other error reaches the model as `tool_failed`, with no detail.
4. List the key in the agent's `tools`. Write a failing test first: unit for the checks, integration for the rows the member may and may not see.

To add a skill:

1. Create `server/agents/skills/<name>/SKILL.md`. The front matter holds `name`, equal to the folder, and `description`, which says when to load it. Add `metadata:` with an indented `tools:` line, a space-separated list, for each tool the skill unlocks. A tool that a skill names is refused until the model loads that skill.
2. Write the body in English. Add no script and no executable file.
3. List the name in the agent's `skills`. The agent must list every tool that the skill names.
4. Run `pnpm check:agents`. CI runs it too.

An entry point that already knows the task passes `entrySkill` to `startRun`, and the run loads that skill before the first model call.

### Run stream

While a model writes, the worker sends the reply in small batches to the private Broadcast channel `agent-run:<run id>`. A batch goes out every 200 milliseconds, or at once when 500 characters wait. A last `end` event says how the run ended. Only the member who owns the run, while active, can join the channel, and no browser can send on it. The worker sends with `realtime.send` over its Postgres connection, so its database role must be allowed to write `realtime.messages`. The `postgres` role is. The stream is a view: the stored message is the answer.

### Local sign-in accounts

The seed ([supabase/seed.ts](supabase/seed.ts)) creates three accounts through the Auth Admin API. All share one password, which is written in that file and works on the local stack only.

| Email | Role | First sign-in |
| --- | --- | --- |
| `admin@example.test` | Admin | Lesson list |
| `member@example.test` | Member with a display name | Lesson list |
| `first-run@example.test` | Member with no display name | Set-password screen |

### Email links

Invitation and recovery emails open `/auth/confirm` on Onda, which starts the session and shows the set-password screen. The links need three settings.

- **Redirect URL.** Set the Auth Site URL to the address members use, for example `https://learn.example.org`. Add `https://learn.example.org/auth/confirm` to the redirect allow-list. Locally, `supabase/config.jsonc` holds both.
- **Email templates.** The links carry a token hash, not Supabase's default link. Set the Invite, Reset Password and Magic Link templates to the ones in [supabase/templates/](supabase/templates/). Locally, `supabase/config.jsonc` points at them. On Supabase Cloud, paste them in Authentication, Email Templates. Self-hosted, set the same templates through Auth's `GOTRUE_MAILER_TEMPLATES_INVITE`, `GOTRUE_MAILER_TEMPLATES_RECOVERY` and `GOTRUE_MAILER_TEMPLATES_MAGIC_LINK`. The emails load the logo from `<Site URL>/brand/onda-reverse-310.png`, so it shows only when the Site URL is public. The Invite template and its subject word a self sign-up differently from an invitation. Copy the Invite subject from `supabase/config.jsonc` too.
- **Sign-in codes.** Set `ONDA_SIGN_IN=otp` to sign members in with an 8-digit code by email in place of a password. Auth sends the Magic Link template, which shows the code. The code length must be 8 (release 0.1.0 needs 6). On Supabase Cloud, set Email OTP Length under Authentication, Sign In / Providers, Email. Self-hosted, set Auth's `GOTRUE_MAILER_OTP_LENGTH=8`. Locally, `supabase/config.jsonc` sets it. The same settings set how long a code lasts.
- **SMTP.** The built-in mailer of Supabase Cloud sends to team members only and is rate-limited. Set your own SMTP host, port, user, password and sender address (Authentication, SMTP Settings; `[auth.email.smtp]` in `supabase/config.jsonc`; `GOTRUE_SMTP_*` self-hosted).

Locally, no mail leaves the machine. Read the emails in the mail catcher at `http://127.0.0.1:54324`.

### Sample content

Content for the first runnable version comes from the seed. It loads sample lessons and one course from [supabase/seed-data/](supabase/seed-data/content.ts), and stops if a lesson breaks a publication rule. You can also edit rows by hand in Supabase Studio.

Sample videos are YouTube links published under Creative Commons Attribution. The seed file credits each one. Add only videos with that licence, and credit them the same way.

The starter course is different content. Its files are in [server/starter/content/](server/starter/content/), one folder for each language, and its videos are the project's own. `pnpm starter:load en vi` loads it into the local stack. It uses the same loader as the seed.

For browser tests, run `pnpm exec playwright install chromium` once, then `pnpm test:e2e`. The command list is in [AGENTS.md](AGENTS.md).

To check that a change did not alter the look, compare every studio screen at 390 and 1280 px before and after. On the code before your change, run `ONDA_VISUAL=1 pnpm test:e2e visual-studio --update-snapshots`. On your change, run it again without `--update-snapshots`. The baselines are local and not committed.

In your pull request, list the license of every package you add. Review rejects GPL and AGPL packages.

## Deploy

An organization installs a published release: see [Install Onda](docs/operator-guide/install-onda.md) and [Upgrade Onda](docs/operator-guide/upgrade-onda.md).

To try your own build, run `docker build -t onda .` and use that image name in a copy of [compose.example.yaml](compose.example.yaml). Check a deployed address with `BASE_URL=https://<address> pnpm test:smoke`. It signs in as `member@example.test` unless you set `ONDA_SMOKE_EMAIL` and `ONDA_SMOKE_PASSWORD`.

## Conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
