package com.voteguard.repository;

import com.voteguard.entity.AuthChallenge;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthChallengeRepository extends JpaRepository<AuthChallenge, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from AuthChallenge c where c.tokenHash = :hash")
    Optional<AuthChallenge> findByHashForUpdate(@Param("hash") String hash);
}
