-- VoteGuard Module 2. Run as a database administrator (not voteguard_app).
-- Non-destructive: creates tables only if they do not already exist.
USE voteguard;

CREATE TABLE IF NOT EXISTS users (
    id BIGINT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL,
    student_id VARCHAR(64) NULL,
    role VARCHAR(20) NOT NULL,
    approval_status VARCHAR(20) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT uq_users_student_id UNIQUE (student_id),
    CONSTRAINT chk_users_role CHECK (role IN ('VOTER', 'ADMIN')),
    CONSTRAINT chk_users_approval CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    CONSTRAINT chk_users_student CHECK (role <> 'VOTER' OR student_id IS NOT NULL),
    INDEX idx_users_role_status (role, approval_status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_credentials (
    user_id BIGINT NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    totp_secret_encrypted VARCHAR(512) NULL,
    totp_enabled BIT(1) NOT NULL DEFAULT b'0',
    last_totp_step BIGINT NULL,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_credentials_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS elections (
    id BIGINT NOT NULL AUTO_INCREMENT,
    title VARCHAR(160) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    start_at DATETIME(6) NOT NULL,
    end_at DATETIME(6) NOT NULL,
    state VARCHAR(24) NOT NULL,
    created_by BIGINT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    closed_at DATETIME(6) NULL,
    results_published_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_elections_creator FOREIGN KEY (created_by) REFERENCES users(id),
    CONSTRAINT chk_elections_dates CHECK (end_at > start_at),
    CONSTRAINT chk_elections_state CHECK (state IN ('DRAFT', 'SCHEDULED', 'CLOSED', 'RESULTS_PUBLISHED')),
    INDEX idx_elections_state_dates (state, start_at, end_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS candidates (
    id BIGINT NOT NULL AUTO_INCREMENT,
    election_id BIGINT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    designation VARCHAR(120) NOT NULL,
    biography VARCHAR(1500) NOT NULL,
    photo_path VARCHAR(255) NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_candidates_election FOREIGN KEY (election_id) REFERENCES elections(id),
    CONSTRAINT uq_candidates_election_id UNIQUE (election_id, id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS election_eligibility (
    id BIGINT NOT NULL AUTO_INCREMENT,
    election_id BIGINT NOT NULL,
    voter_id BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_eligibility_election_voter UNIQUE (election_id, voter_id),
    CONSTRAINT fk_eligibility_election FOREIGN KEY (election_id) REFERENCES elections(id),
    CONSTRAINT fk_eligibility_voter FOREIGN KEY (voter_id) REFERENCES users(id),
    INDEX idx_eligibility_voter (voter_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ballots (
    id VARCHAR(36) NOT NULL,
    election_id BIGINT NOT NULL,
    candidate_id BIGINT NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_ballots_election FOREIGN KEY (election_id) REFERENCES elections(id),
    CONSTRAINT fk_ballots_candidate FOREIGN KEY (candidate_id) REFERENCES candidates(id),
    CONSTRAINT fk_ballots_candidate_election FOREIGN KEY (election_id, candidate_id)
        REFERENCES candidates(election_id, id),
    INDEX idx_ballots_election_candidate (election_id, candidate_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS voter_participation (
    id BIGINT NOT NULL AUTO_INCREMENT,
    election_id BIGINT NOT NULL,
    voter_id BIGINT NOT NULL,
    voted_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_participation_election_voter UNIQUE (election_id, voter_id),
    CONSTRAINT fk_participation_election FOREIGN KEY (election_id) REFERENCES elections(id),
    CONSTRAINT fk_participation_user FOREIGN KEY (voter_id) REFERENCES users(id),
    CONSTRAINT fk_participation_eligible FOREIGN KEY (election_id, voter_id)
        REFERENCES election_eligibility(election_id, voter_id),
    INDEX idx_participation_voter (voter_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    actor_id BIGINT NULL,
    action VARCHAR(80) NOT NULL,
    target_type VARCHAR(50) NULL,
    target_id VARCHAR(64) NULL,
    detail VARCHAR(500) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id),
    INDEX idx_audit_created_at (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS recovery_codes (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    code_hash VARCHAR(100) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    used_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_recovery_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_recovery_user_used (user_id, used_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_challenges (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    purpose VARCHAR(24) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    failed_attempts INT NOT NULL DEFAULT 0,
    consumed_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_challenges_hash UNIQUE (token_hash),
    CONSTRAINT fk_challenges_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT chk_challenge_purpose CHECK (purpose IN ('ENROLLMENT', 'LOGIN')),
    CONSTRAINT chk_challenge_attempts CHECK (failed_attempts >= 0),
    INDEX idx_challenges_user_expiry (user_id, expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_sessions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    jti_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    revoked_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_sessions_jti_hash UNIQUE (jti_hash),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_sessions_user_expiry (user_id, expires_at)
) ENGINE=InnoDB;
