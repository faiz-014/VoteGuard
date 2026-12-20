package com.voteguard.dto;

import java.util.List;
import com.voteguard.enums.ApprovalStatus;

public record TotpEnabledResponse(boolean twoFactorEnabled, String nextStep,
                                  ApprovalStatus approvalStatus, List<String> recoveryCodes) {
    @Override public String toString() { return "TotpEnabledResponse[recoveryCodes=REDACTED]"; }
}
