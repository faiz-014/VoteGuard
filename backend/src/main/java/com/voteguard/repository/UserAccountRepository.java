package com.voteguard.repository;

import com.voteguard.entity.UserAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import com.voteguard.enums.*;
import java.util.Optional;
import java.util.List;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {
    Optional<UserAccount> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByStudentIdIgnoreCase(String studentId);
    boolean existsByRole(Role role);
    List<UserAccount> findByRoleOrderByIdDesc(Role role);
    long countByRole(Role role);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from UserAccount u where u.id = :id")
    Optional<UserAccount> findForUpdate(@Param("id") Long id);
    List<UserAccount> findByRoleAndApprovalStatus(Role role, ApprovalStatus approvalStatus);
    long countByRoleAndApprovalStatus(Role role, ApprovalStatus approvalStatus);
}
