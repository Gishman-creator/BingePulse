# BingePulse

## Versioning

The app uses **semantic versioning** `v{MAJOR}.{MINOR}.{PATCH}`, derived from git and shown in the footer. `6003c4d` (first production deployment on Turso) is v1.0.0. Every **feature** commit raises MINOR (PATCH resets to 0); every other commit (fix, docs, chore, refactor, style, test, ci) raises PATCH; only a breaking change raises MAJOR. Start every commit subject with a type: `feat:` for something users can newly do, otherwise `fix:`, `docs:`, `chore:`, `refactor:`, `style:`, `test:` or `ci:`; add `!` (`feat!:`) for a breaking change.

Before committing run, from the repo root, `python scripts/version.py --next feat` (or `--next fix`, or `--next feat!`) and commit the files it writes (`VERSION.json`, `lib/app-version.json`, `docs/VERSION-HISTORY.md`) with the change. Never edit those by hand. The commit being made shows as "this commit" in the history until the next run fills in its hash.
