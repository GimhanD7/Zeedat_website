# Database workspace

These directories are intentionally empty until the data model is agreed:

- `migrations/`: ordered changes, suggested naming `YYYYMMDDHHMM_description.sql`.
- `schema/`: reviewed schema snapshots.
- `seeds/`: synthetic local development data only; no customer data or credentials.

No migration runner, tables, database user, or database is created in this phase. Do not execute these directories automatically. Select a migration tool and document its apply/rollback procedure when database work begins.

The backend's PDO factory expects local `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` settings. Use a dedicated development account when enabling it. The health endpoint never invokes this factory.
