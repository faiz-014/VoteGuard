package com.voteguard.repository;

import com.voteguard.entity.ElectionEligibility;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ElectionEligibilityRepository extends JpaRepository<ElectionEligibility, Long> {
    boolean existsByElection_IdAndVoter_Id(Long electionId, Long voterId);
    List<ElectionEligibility> findByVoter_Id(Long voterId);
    List<ElectionEligibility> findByElection_Id(Long electionId);
    long countByElection_Id(Long electionId);
}
