package com.voteguard.repository;

import com.voteguard.entity.Candidate;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CandidateRepository extends JpaRepository<Candidate, Long> {
    List<Candidate> findByElection_IdOrderByIdAsc(Long electionId);
    @Query("select c.election.id from Candidate c where c.id = :candidateId")
    Optional<Long> findElectionId(@Param("candidateId") Long candidateId);
    long countByElection_Id(Long electionId);
    Optional<Candidate> findByIdAndElection_Id(Long id, Long electionId);
}
