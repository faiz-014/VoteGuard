package com.voteguard.dto;
import java.time.Instant;
public record VoteReceipt(Long electionId, boolean voted, Instant votedAt) {}
