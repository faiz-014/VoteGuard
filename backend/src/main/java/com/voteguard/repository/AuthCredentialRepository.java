package com.voteguard.repository;

import com.voteguard.entity.AuthCredential;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthCredentialRepository extends JpaRepository<AuthCredential, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from AuthCredential c where c.userId = :userId")
    Optional<AuthCredential> findForUpdate(@Param("userId") Long userId);
}
