package com.voteguard.repository;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@EnabledIfEnvironmentVariable(named = "VG_RUN_DB_TESTS", matches = "true")
class SchemaIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired UserAccountRepository users;
    @Autowired AuthCredentialRepository credentials;
    @Autowired ElectionRepository elections;
    @Autowired CandidateRepository candidates;
    @Autowired ElectionEligibilityRepository eligibility;
    @Autowired BallotRepository ballots;
    @Autowired VoterParticipationRepository participation;
    @Autowired AuditLogRepository audit;
    @Autowired RecoveryCodeRepository recovery;
    @Autowired AuthChallengeRepository challenges;
    @Autowired AuthSessionRepository sessions;

    @Test void criticalConstraintsExist() {
        String sql = "SELECT COUNT(*) FROM information_schema.table_constraints "
                + "WHERE table_schema = DATABASE() AND table_name = ? AND constraint_name = ? AND constraint_type = ?";
        assertEquals(1L, jdbc.queryForObject(sql, Long.class, "voter_participation",
                "uq_participation_election_voter", "UNIQUE"));
        assertEquals(1L, jdbc.queryForObject(sql, Long.class, "voter_participation",
                "fk_participation_eligible", "FOREIGN KEY"));
        assertEquals(1L, jdbc.queryForObject(sql, Long.class, "ballots",
                "fk_ballots_candidate_election", "FOREIGN KEY"));
    }

    @Test void repositoriesCanReadRealDatabase() {
        assertDoesNotThrow(() -> {
            users.count(); credentials.count(); elections.count(); candidates.count();
            eligibility.count(); ballots.count(); participation.count(); audit.count();
            recovery.count(); challenges.count(); sessions.count();
        });
    }
}
