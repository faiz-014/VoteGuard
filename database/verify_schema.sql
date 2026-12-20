USE voteguard;
SHOW TABLES;
SELECT COUNT(*) AS expected_tables_found
FROM information_schema.tables
WHERE table_schema = 'voteguard'
  AND table_name IN ('users','auth_credentials','elections','candidates','election_eligibility',
    'ballots','voter_participation','audit_logs','recovery_codes','auth_challenges','auth_sessions');
SELECT table_name, constraint_name, constraint_type
FROM information_schema.table_constraints
WHERE table_schema = 'voteguard'
ORDER BY table_name, constraint_type, constraint_name;
SELECT id, title, state, start_at, end_at FROM elections;
SELECT id, election_id, full_name FROM candidates;
