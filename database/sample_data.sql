-- Optional fictional demo data. No accounts, credentials, eligibility or ballots.
USE voteguard;
START TRANSACTION;

INSERT INTO elections (title, description, start_at, end_at, state, created_at, updated_at)
SELECT 'Demo Student Council Election', 'Fictional demonstration election. Draft until configured by an administrator.',
       UTC_TIMESTAMP(6) + INTERVAL 1 DAY, UTC_TIMESTAMP(6) + INTERVAL 2 DAY,
       'DRAFT', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
WHERE NOT EXISTS (SELECT 1 FROM elections WHERE title = 'Demo Student Council Election');

SET @demo_election_id = (
    SELECT id FROM elections WHERE title = 'Demo Student Council Election' ORDER BY id LIMIT 1
);
-- Only add sample candidates while the sample election remains a draft.
INSERT INTO candidates (election_id, full_name, designation, biography, created_at)
SELECT e.id, 'Aarav Sen', 'Student Council President', 'Fictional demo candidate.', UTC_TIMESTAMP(6)
FROM elections e
WHERE e.id = @demo_election_id AND e.state = 'DRAFT'
  AND NOT EXISTS (SELECT 1 FROM candidates WHERE election_id = e.id AND full_name = 'Aarav Sen');

INSERT INTO candidates (election_id, full_name, designation, biography, created_at)
SELECT e.id, 'Meera Das', 'Student Council President', 'Fictional demo candidate.', UTC_TIMESTAMP(6)
FROM elections e
WHERE e.id = @demo_election_id AND e.state = 'DRAFT'
  AND NOT EXISTS (SELECT 1 FROM candidates WHERE election_id = e.id AND full_name = 'Meera Das');

COMMIT;
