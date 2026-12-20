package com.voteguard.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record RecoveryRequest(
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
        @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String challengeToken,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
        @NotBlank @Pattern(regexp = "(?i)(?:[0-9a-f]{24}|[0-9a-f]{4}(?:-[0-9a-f]{4}){5})") String recoveryCode) {
    @Override public String toString() { return "RecoveryRequest[redacted]"; }
}
