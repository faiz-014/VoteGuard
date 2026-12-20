package com.voteguard.dto;
public record CandidateResult(Long candidateId, String fullName, String designation, String photoPath,
                              long votes, double percentage) {}
