package com.voteguard.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "election_eligibility", uniqueConstraints = @UniqueConstraint(name = "uq_eligibility_election_voter", columnNames = {"election_id", "voter_id"}))
public class ElectionEligibility {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "election_id", nullable = false)
    private Election election;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "voter_id", nullable = false)
    private UserAccount voter;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    public ElectionEligibility() {}

    public Long getId() { return id; }

    public Election getElection() { return election; }
    public void setElection(Election election) { this.election = election; }

    public UserAccount getVoter() { return voter; }
    public void setVoter(UserAccount voter) { this.voter = voter; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now(ZoneOffset.UTC);
    }


}
