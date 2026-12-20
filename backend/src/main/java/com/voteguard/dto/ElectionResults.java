package com.voteguard.dto;
import java.util.List;
public record ElectionResults(ElectionSummary election, long eligibleVoters, long totalVotes,
                              double turnoutPercentage, List<CandidateResult> candidates,
                              String outcome, List<Long> leadingCandidateIds) {}
