package com.voteguard.dto;

import java.time.Instant;
import com.voteguard.enums.ApprovalStatus;

public record AuthStepResponse(String nextStep, String challengeToken,
                               Instant expiresAt, ApprovalStatus approvalStatus) {
    @Override public String toString() { return "AuthStepResponse[nextStep=" + nextStep + ", challengeToken=REDACTED]"; }
}
