package com.voteguard.repository;

import com.voteguard.entity.Ballot;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BallotRepository extends JpaRepository<Ballot, String> {
    long countByElection_Id(Long electionId);
    long countByElection_IdAndCandidate_Id(Long electionId, Long candidateId);
}
