package com.voteguard.dto;

import java.time.Instant;

public record TokenResponse(String tokenType, String accessToken, Instant expiresAt, UserSummary user) {
    @Override public String toString() { return "TokenResponse[accessToken=REDACTED]"; }
}
