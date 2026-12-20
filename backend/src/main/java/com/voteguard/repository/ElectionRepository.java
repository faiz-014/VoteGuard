package com.voteguard.repository;

import com.voteguard.entity.Election;
import org.springframework.data.jpa.repository.JpaRepository;
import com.voteguard.enums.*;
import java.util.Optional;
import java.util.List;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ElectionRepository extends JpaRepository<Election, Long> {
    List<Election> findByState(ElectionState state);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Election e where e.id = :id")
    Optional<Election> findForUpdate(@Param("id") Long id);
}
