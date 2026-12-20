package com.voteguard.dto;

import java.time.Instant;

public record TotpSetupResponse(String secret, String qrCodeDataUrl, String otpauthUri,
                                String accountEmail, Instant expiresAt) {
    @Override public String toString() { return "TotpSetupResponse[redacted]"; }
}
