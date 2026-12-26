---
name: data-model-designer
description: >
  Designs Onda's data models and writes table references in docs/data-models/. Use
  before a migration adds or reshapes a table, column, constraint or access rule, when a
  model needs a status/state lifecycle or a transitions, history or timeline table, and
  for every edit to those docs. Vietnamese triggers: "thiết kế data model", "thiết kế
  bảng", "thêm bảng", "viết data model", "bảng transitions", "lịch sử trạng thái".
allowed-tools: Read, Write, Edit, Glob, Grep, Skill, Bash(wc *), Bash(ls *), Bash(grep *)
metadata:
  internal: true
---

# Data-Model Design

Design the model, then record it as a table reference in `docs/data-models/`. The doc
comes before the migration and is its brief. This skill stops at the doc.

A model doc is pure reference. Its reader scans for one column, constraint or access row.
`docs/data-models/README.md` owns the folder layout and file names.

## Workflow

1. **Locate** the schema through `docs/data-models/README.md`. Read its README and the
   target table page. Follow a foreign key or shared rule only when the change touches it.
   Read `docs/adr/README.md` and the relevant feature and workflow pages for business
   meaning. Link to that meaning. Do not copy it.
2. **Design** each table with `references/conventions.md`: placement, shared columns,
   access profile. A `status` or `state` column also takes "Lifecycle".
3. **Write** each table per "Table template". Invoke `diataxis-writer` and write as
   reference. It owns the craft of a reference page. This file owns what belongs in one.
4. **Test** every sentence you wrote against "What belongs".
5. **Check** with the "Checklist".
6. **Hand over** per "Hand-over".

## Ground rules

- **No guesses.** A business rule comes from the person or from a linked doc: who may do
  what, which step follows which, what is required when. If a rule is unknown and someone
  can answer, ask before you write. Otherwise it is a Hand-over question and stays out of
  the doc. Add no column that only a guess needs.
- **Smallest diff.** Change only the lines the design needs.
- **Once.** A fact has one home across the model docs. Do not repeat a constraint
  elsewhere.
- **Meaning first.** If business meaning disagrees with the stored shape, settle it in the
  feature page or an ADR first. Never infer meaning from a table shape.
- **Picks.** Where the conventions leave a structural choice open, such as nullability or
  the scope of a unique key, pick one and write the doc to it. List it under the
  Hand-over's "Picks". A pick is never a business rule.

## Style

- One fact per sentence. One sentence per Description cell, 12 words or fewer where
  possible.
- Prefer a small table or 2 to 4 bullets to a paragraph.
- Give a rationale in one line plus an ADR link. The argument lives in the ADR.
- Use plain words: "the member who created it".

## Table template

```markdown
# `<schema>.<table>`

One sentence that says what a row is. **Designed, not yet built.**

| Field | Type | Description |
| :---- | :--- | :---------- |

## Constraints
## CRUD permissions
## Notes
```

Keep the "Designed, not yet built" label until a merged migration creates the table.
Include Constraints and Notes only when they have content. Put nothing between the field
table and the next heading.

**Description** carries the facts inline: `Primary key.`, `_Nullable._`, `FK to x.y.`,
defaults, and value sets (`text` + `CHECK`). It says what the column holds, never what the
product does with it.

Collapse a repeated field group into one row:
`created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields.

**Constraints** holds unique keys, multi-column rules and foreign keys that need more than
the Description cell. State each one declaratively.

**CRUD permissions** always has these four rows:

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | Per profile. |
| **Read** | Creator | The learner's own rows. |
| **Update** | Never | Append-only. |
| **Delete** | Never | Soft delete only. |

- `Who` is a role word. Use the roles that `docs/features/` defines, plus Server, Creator
  and Never.
- If nobody stated who, write "Undecided" in both cells. If only the condition is unknown,
  write "Undecided" under Conditions.
- Delete covers removal only: soft delete, hard delete or Never. A lifecycle value is not a
  deletion.
- A table that matches an access profile opens the section with "Profile `<name>`." A row
  the profile answers reads "Per profile." Spell out only a row that deviates.
- A table that matches no profile documents its access in full.

**Notes** holds 2 to 4 one-line bullets, with an ADR link where the reason is argued.

## Lifecycle

Name a lifecycle column `status` or `state`. The person who designs the table picks.

The table page holds the value set and the default. The domain's page in
`docs/workflows/` holds everything else: which step follows which, who may take it, which
values are final.

- The Description cell reads: `text` + `CHECK`: `draft`, `published`. Default `draft`. Add
  a link to the workflow page when one exists.
- A CRUD condition that depends on the lifecycle reads "Per workflow."
- A two-value toggle needs no workflow page. Its effect on the product belongs to the
  feature page.
- **Transition log.** Add `<entity>_transitions` for three or more values, a loop, or an
  on-screen timeline. Read `references/transitions.md` first.
- A lifecycle with a transition log has a workflow page. If none exists, create it through
  `diataxis-writer` with only what the person stated.

## What belongs

A model doc states the physical contract. For any sentence, ask:

> **What would have to happen for this sentence to become false?**

If the answer is "a migration ships", keep it. Otherwise move it and link to its new home.

| What makes it false | Examples | Where it goes |
| :--- | :--- | :--- |
| Time passes | "Amended in May", "this used to be a column", migration file names | Delete it. Git holds the past. |
| The argument changes | More than two lines of reasons or alternatives | An ADR |
| The code is rewritten | DDL, function names, trigger bodies, policy SQL, index statements | The migration |
| Someone decides differently | How search matches, screen defaults, deferred features | `docs/features/` or `docs/workflows/` |

- State behavior declaratively: "The system generates the code at creation."
- Unique keys, foreign keys, value sets, nullability and defaults are contract facts. Keep
  them.
- Do not add an "Out of scope" section. Put scope in the Hand-over.
- Never delete a fact during a trim without a link to where it now lives.

## Hand-over

The message to the person carries what the doc must not. Use this order and skip empty
parts:

- **Conflicts.** Where the request disagrees with a feature page, workflow or ADR. Name
  both sides. The person settles it.
- **Open questions.** Business rules you needed and nobody stated. Ask only when the answer
  changes a column, a constraint or an access row.
- **Picks.** Structural choices the conventions left open, one line each with the reason.
- **Left out.** What the domain needs and this design does not cover.
- **For the migration.** Mechanisms the doc only states declaratively, including an RLS
  policy and a test for each access rule.

## Checklist

Over the lines you wrote:

- Each sentence passes the test in "What belongs".
- Each access rule and lifecycle rule traces to the person's words or a linked doc.
- No column identifies a tenant (ADR-0001).
- Every `status` or `state` column has a transition log, or too few values to need one.
- The relationship diagram in the schema README is the only fenced block.
- `grep -nE "[0-9]{4}-[0-9]{2}-[0-9]{2}" <file>` finds dates only in frontmatter.
- `grep -inE "create (or replace )?(function|trigger|policy|index)|security definer" <file>`
  finds nothing.
- Frontmatter `updated` is current. `related` lists the schema README and linked ADRs.
- The schema index and the global index list every new page.
- A page over 200 lines has been checked for content that belongs elsewhere.
