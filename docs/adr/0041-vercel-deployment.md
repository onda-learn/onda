---
title: "ADR-0041: Run Onda on Vercel, with the worker as a daemon from the published image"
type: adr
id: ADR-0041
template: decision-record
version: 1.0.0
status: proposed
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-23
related: [README.md, 0001-nextjs-and-supabase.md, 0028-job-queue.md, 0029-worker-database-access.md, 0037-one-image-and-database-command.md, ../features/installation-and-upgrades.md, ../operator-guide/run-onda-on-vercel.md]
tags: [deployment, vercel, worker]
---

# ADR-0041: Run Onda on Vercel, with the worker as a daemon from the published image

## Status

**Proposed** on 2026-12-23. It is accepted when the last check under [Confirmation](#confirmation) passes on a real project.

It extends [ADR-0037](0037-one-image-and-database-command.md) with a second way to host the web app. Docker stays supported.

## Context

Some organizations host on Vercel and have no server of their own.

- Vercel builds the web app from source. It does not run it from Onda's image.
- The worker polls Postgres all the time. A function that ends after a request cannot do that.
- [Vercel Daemons](https://vercel.com/docs/daemons) run a container all the time, with no inbound traffic, in the project of the web app. They are in public beta.
- Vercel does not publish files under a daemon's `root` as static assets. With the repository root as `root`, the web app could lose `public/`.

## Decision drivers

1. The web app and the worker must run the same version.
2. The worker's code must stay the same on every host.
3. An organization must be able to leave the beta feature without a code change.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A daemon that runs the published image** | One project and one deployment. No second build. The image is the one Docker installations run. | Beta. Needs a published release. |
| A daemon built from the repository's `Dockerfile` | Runs any commit | Builds the web app twice. Its `root` would be the whole repository. |
| The worker on another container host | No beta feature | A second provider, and two versions to keep equal |
| Vercel Workflow in place of the worker | No process to keep running | Rewrites how runs execute, and leaves Docker installations with a second engine |

## Decision

We will support Vercel with the web app built from a release tag and the worker as a daemon that runs that release's image.

1. `deploy/vercel-worker/Dockerfile` names the published image of the version in `package.json`, and the worker's command. The release check fails when the versions differ.
2. `vercel.example.json` holds the project configuration. An organization copies it to `vercel.json` and sets its region. The repository itself has no `vercel.json`.
3. Only the `production` branch deploys. It holds a release tag and the organization's `vercel.json`.
4. One worker instance runs. It gets 60 seconds to stop, twice what the worker takes to finish a job.
5. The operator applies migrations with the image's database command, before the deployment. No build or deployment step applies them.
6. When the daemon does not serve an organization, the same image runs as the worker on any container host.

## Consequences

### Easier

- An organization needs no server.
- A merge of a release tag moves the web app and the worker together.

### Harder

- Vercel gives a project's variables to the web app and the daemon alike, so the web app's environment holds `DATABASE_URL`. The web app still opens no direct connection ([ADR-0029](0029-worker-database-access.md)).
- During an upgrade, the old version runs on the new database until the deployment ends.
- Two workers overlap for a short time at each deployment. Jobs are already safe to repeat ([ADR-0028](0028-job-queue.md)).
- An organization that changes Onda's code must publish its own image and name it in the worker's `Dockerfile`.

## Confirmation

- A unit test fails a worker `Dockerfile` that names another version.
- The worker container starts on a local stack, reports itself alive and exits with code 0 when stopped.
- On a Vercel project with Supabase Cloud, a member signs in, Mây answers, a file uploads, images in `public/` load, and an upgrade to a newer release keeps the data.

## Links

- [Run Onda on Vercel](../operator-guide/run-onda-on-vercel.md)
- [Vercel Daemons configuration](https://vercel.com/docs/daemons/config-reference)
