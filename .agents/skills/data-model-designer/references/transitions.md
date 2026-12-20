# Transition log

A model with a lifecycle keeps one append-only row for each change of its lifecycle
column. The rows live in a sibling table, `<schema>.<entity>_transitions`. Every domain
uses this one shape, so every timeline reads the same way.

## When to adopt

Adopt it when any of these holds:

- The lifecycle has three or more values.
- The lifecycle can loop, such as reject and resubmit.
- A screen shows the timeline, or an audit needs who and when for every step.

Skip it for a two-value toggle. `updated_at` and `updated_by` already answer that.

## Derive it from the parent

Design the parent first. The log follows it and never forces a change on it.

- **Column name.** The log mirrors the parent's word: `from_status` and `to_status`, or
  `from_state` and `to_state`.
- **Value set.** Both log columns carry the parent's `CHECK` value set.
- **Entity name.** Use the parent table's name in the singular: `learning.lessons` gives
  `learning.lesson_transitions`, with the FK column `lesson_id`.

## What the parent must provide

The system writes each log row from the parent's old and new row. The parent needs:

- `created_by` and `updated_by`. Each operation that moves the lifecycle sets `updated_by`
  in the same write.
- A reason column, such as `rejection_reason`, for each transition that takes a reason.

Do not add a `<status>_at` and `<status>_by` pair for each status. The log owns the
timeline. Add one milestone column only when a documented list filters or sorts on it.

## Doc template

Write a separate table page and link it with its parent. Replace only the placeholders.
`<col>` is `status` or `state`.

```markdown
# `<schema>.<entity>_transitions`

One append-only row for each <col> change of a <entity>.

| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `uuid` | Primary key. |
| `<entity>_id` | `uuid` | FK to `<schema>.<entities>`. |
| `from_<col>` | `text` | _Nullable._ `NULL` only on the first row. Same value set as `to_<col>`. |
| `to_<col>` | `text` | `text` + `CHECK`: the value set of `<schema>.<entities>.<col>`. |
| `reason` | `text` | _Nullable._ Set only for <the transitions that take a reason>. |
| `transition_seq` | `bigint` | System-assigned, unique. Order within one <entity>'s timeline. |
| `created_at`, `created_by` | Multiple | The moment and the actor of the change. |

## Constraints

- `unique (transition_seq)`.
- `from_<col>` differs from `to_<col>`.
- `from_<col>` is `NULL` exactly when `to_<col> = '<initial>'`.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | Written with each <col> change, in the same write. |
| **Read** | Per parent | Whoever may read the parent <entity>. |
| **Update** | Never | Append-only. |
| **Delete** | Never | Append-only. |
```

Drop the `reason` row when no transition takes one.

If the lifecycle can return to its initial value, replace the last constraint with:
`from_<col>` is `NULL` only when `to_<col> = '<initial>'`.

## Fixed choices

- The actor is `created_by`. `NULL` means a system action.
- `transition_seq` is one sequence for the whole table, and it has gaps. Sort a timeline by
  it, because two changes in one transaction share a timestamp. Never show it to a user.
- The system writes every row. An edit that leaves the lifecycle column alone writes none.
- The database refuses a change to an existing row.

## Handing over to the migration

Put this brief in the Hand-over's "For the migration" part:

- A trigger on the parent inserts the log row after an insert or a lifecycle change.
- A trigger on the log refuses update and delete.
- RLS is on. The select policy reuses the parent's visibility.
- Deleting or erasing a parent needs a decision about its log rows.
