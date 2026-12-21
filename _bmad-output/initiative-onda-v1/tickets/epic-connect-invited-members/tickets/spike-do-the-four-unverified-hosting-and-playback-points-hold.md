---
id: 3
type: spike
title: "Do the four unverified hosting and playback points hold"
parent: epic-connect-invited-members
covers: []
context:
  - docs/adr/0013-video-playback.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0003-file-storage.md
  - docs/adr/0019-studio-authoring.md
after: [1]
refined: true
hitl: true
risk: high
---

# Do the four unverified hosting and playback points hold

## Description

Four points that v0.1 relies on are unverified: (1) applying Onda migrations to a self-hosted Supabase stack; (2) self-hosted Studio sending an invitation and editing a table row, as ADR-0019 authoring needs; (3) a resumable upload with a signed upload token; (4) the video `ended` event per source (YouTube, Vimeo, direct MP4, on-demand HLS) on real phones. Uploads (2.2) and the release gate wait on the answers. A person runs parts 2 and 4 on real hardware.

## Approach

1. Stand up the self-hosted Docker Compose stack at the version recorded in the findings.
2. Apply a throwaway migration with the Supabase CLI against that stack; record the exact command.
3. In self-hosted Studio, send an invitation and edit a row in the table editor and the SQL editor.
4. Prototype a resumable upload with a server-signed upload token against local and self-hosted Storage.
5. Play one recording per source to its end through a react-player prototype on one iPhone and one Android phone.
6. Time box: three working days. Exit when each point has a yes, a no, or a workaround.

## Acceptance Criteria

1. **Migrations on self-hosted:** Record the command that applies migrations to a self-hosted database, and its result.
   Verify: findings file, section Migrations.
2. **Studio on self-hosted:** Record whether invite, table row edit and SQL editor calls work on self-hosted Studio, with the version.
   Verify: findings file, section Studio.
3. **Resumable upload:** Show an interrupted upload resuming with a signed token, and record the token lifetime and size limit seen.
   Verify: findings file, section Uploads; prototype path named there.
4. **Ended event per source:** Record, per source and phone, whether `ended` fires and whether the next quiz opens.
   Verify: findings file, section Playback, one row per source and phone.
5. **Recorded decision:** Write any change to ADR-0013 or ADR-0015 as an amendment, and link it from the findings.
   Verify: the ADR's Status section links the findings.
6. **Owner sign-off:** The maintainer accepts the findings.
   Verify: a dated `Decision:` line in this file's Notes.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Notes
- adr — docs/adr/0013-video-playback.md, section Not decided
- adr — docs/adr/0015-cloud-and-self-hosted.md, section Not decided
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Deferred decisions and risks (OQ-3)

## Notes

- Findings go to `_bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/tickets/spike-do-the-four-unverified-hosting-and-playback-points-hold-findings.md`.
- Not test-first: a spike produces evidence, not product code. Throwaway prototypes stay out of `app/` and `features/`.
- Release checks: evidence for check 1 (interrupted upload) and check 2 (video plays on a phone and opens the next quiz).
