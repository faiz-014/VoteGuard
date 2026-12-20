package com.voteguard.repository;

import com.voteguard.entity.VoterParticipation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface VoterParticipationRepository extends JpaRepository<VoterParticipation, Long> {
    boolean existsByElection_IdAndVoter_Id(Long electionId, Long voterId);
    List<VoterParticipation> findByVoter_IdOrderByVotedAtDesc(Long voterId);
    long countByElection_Id(Long electionId);
}
