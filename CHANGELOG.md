# Changelog

## 0.4.0

- Mây writes flashcards for a draft lesson when the author asks.
- Mây keeps source text that the author pastes, as notes on the draft. A draft holds up to 3 notes.
- The author sees a draft's flashcards and notes beside the draft. The admin who reviews the lesson sees them too.
- Mây follows written guidance when it designs slides, quiz questions and flashcards.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.4.0/docs/workflows/upgrade-onda.md) apply it.

No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.3.0

- Learners who finish a course can take a quiz drawn from its lessons.
- Admins turn that quiz on or off for each course, in Supabase Studio.

### Upgrade notes

One database migration is new. The [upgrade steps](https://github.com/onda-learn/onda/blob/v0.3.0/docs/workflows/upgrade-onda.md) apply it.

Every existing course gets the quiz. To leave a course without it, [turn its quiz off](https://github.com/onda-learn/onda/blob/v0.3.0/docs/workflows/manage-course.md#turn-the-course-quiz-on-or-off) after the upgrade.

No setting is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.2.0

- Operators can send Mây's steps to an OpenTelemetry platform.
- Sign-in codes are 8 digits, up from 6.

### Upgrade notes

New optional settings: `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS` and `ONDA_TELEMETRY_CONTENT`. Unset, nothing changes.

With `ONDA_SIGN_IN=otp`, set Auth's email code length to 8 when you upgrade. A 6-digit code no longer signs anyone in. [Sign-in codes](CONTRIBUTING.md#email-links) says where.

No database migration is new.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17

## 0.1.0

- Learners watch lessons, practice and review.
- Learners follow a video with captions in their language.
- Mây, the companion, helps learners study.
- Members share lessons.
- Operators install Onda and upgrade it.
- Operators load a starter course about Onda, in English, Vietnamese or both.

### Upgrade notes

First release. Nothing to upgrade from.

### Tested with

- Supabase CLI 3.7.0
- Postgres 17
