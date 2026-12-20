package com.voteguard.dto;
import com.voteguard.enums.ApprovalStatus;
import jakarta.validation.constraints.NotNull;
public record VoterStatusRequest(@NotNull ApprovalStatus status) {}
