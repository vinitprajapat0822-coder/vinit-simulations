# VSH PYQ Social Rooms — Setup

A dedicated VSH Supabase project is required. The connected account currently shows unrelated inactive KIARAA and AWPL Store projects; do not apply this schema to either.

## Included

- Email magic-link sign-in.
- User-chosen display name; email address is never displayed to room members.
- Private 1-v-1 rooms with random invite codes.
- Two-member maximum and 14-day expiry.
- Per-question progress sync.
- A leaderboard showing questions solved, correct answers, accuracy and friendly practice points.
- A 20-second refresh interval while the room is open.

The points system awards 10 practice points per correct answer. These are not official JEE marks. The current starter bank sends correctness from the browser, so a technically capable participant can tamper with it. This leaderboard is intended for informal friend competition, not prizes or high-stakes ranking. Server-authoritative scoring needs a verified question/answer dataset and a server-side grading function.

## 1. Create a VSH-specific Supabase project

Create a project named vsh-pyq-social in an appropriate region. The repository does not create a new cloud project or incur a cloud charge automatically.

In the Supabase SQL Editor, apply the whole file at supabase/pyq-social-setup.sql. It creates four RLS-enabled tables and three authenticated RPC functions. The leaderboard and join functions use explicit auth.uid() and membership checks; anon/public execution is revoked.

## 2. Configure the public browser client

Copy the Project URL and publishable key from Supabase Project Settings → API Keys into vsh-pyq-config.js:

    window.VSH_SUPABASE_CONFIG = {
      url: "https://YOUR_PROJECT_REF.supabase.co",
      publishableKey: "sb_publishable_..."
    };

The publishable key is intended for browser use. Never place a service_role key, secret key or database password in the repository or frontend.

## 3. Configure Auth redirects

In Supabase Authentication → URL Configuration:
- Site URL: https://vinit-simulation.is-a.dev
- Additional redirect URL: https://vinit-simulation.is-a.dev/*
- Add an exact preview origin when testing previews.

For production traffic, configure trusted SMTP and CAPTCHA in Supabase Auth.

## 4. Two-device verification

1. Sign in with two separate test accounts in two browser profiles/devices.
2. Account A creates a room and shares the code.
3. Account B joins; a third account must be rejected because capacity is two.
4. Solve questions from both accounts. Check that solved/correct/accuracy values appear in both scoreboards.
5. Verify a non-member cannot call the leaderboard RPC for the room.
6. Verify malformed/expired invite codes are rejected.
7. Run Supabase Security Advisor and verify RLS on all four tables.

## Connection status

The SQL and browser client are included in the branch. The live project is not provisioned/configured yet. Until the project URL/key are set and the SQL is applied, the panel deliberately reports that online sync is disconnected while local practice continues.
