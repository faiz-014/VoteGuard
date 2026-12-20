package com.voteguard.repository;

import com.voteguard.entity.AuthSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface AuthSessionRepository extends JpaRepository<AuthSession, Long> {
    Optional<AuthSession> findByJtiHash(String jtiHash);
}
