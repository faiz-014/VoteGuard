package com.voteguard.dto;
import java.util.List;
public record EligibilityResponse(Long electionId, List<Long> voterIds, long eligibleVoters) {}
