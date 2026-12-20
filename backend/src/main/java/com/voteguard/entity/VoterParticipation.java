package com.voteguard.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "voter_participation", uniqueConstraints = @UniqueConstraint(name = "uq_participation_election_voter", columnNames = {"election_id", "voter_id"}))
public class VoterParticipation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "election_id", nullable = false)
    private Election election;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "voter_id", nullable = false)
    private UserAccount voter;

    @Column(name = "voted_at", nullable = false)
    private LocalDateTime votedAt;

    public VoterParticipation() {}

    public Long getId() { return id; }

    public Election getElection() { return election; }
    public void setElection(Election election) { this.election = election; }

    public UserAccount getVoter() { return voter; }
    public void setVoter(UserAccount voter) { this.voter = voter; }

    public LocalDateTime getVotedAt() { return votedAt; }
    public void setVotedAt(LocalDateTime votedAt) { this.votedAt = votedAt; }

    @PrePersist
    void onCreate() {
        if (votedAt == null) votedAt = LocalDateTime.now(ZoneOffset.UTC);
    }


}
