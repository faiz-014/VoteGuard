package com.voteguard.dto;
import java.time.Instant;
public record ParticipationItem(Long electionId, String electionTitle, Instant votedAt) {}
