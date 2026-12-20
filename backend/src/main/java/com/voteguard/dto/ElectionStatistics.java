package com.voteguard.dto;
public record ElectionStatistics(ElectionSummary election, long eligibleVoters, long votesCast,
                                 double turnoutPercentage, long candidateCount) {}
