package com.voteguard.dto;
import java.util.List;
public record VoterElectionDetails(ElectionSummary election, boolean hasVoted, List<CandidateSummary> candidates) {}
