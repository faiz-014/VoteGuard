package com.voteguard.dto;
import jakarta.validation.constraints.*;
import java.util.List;
public record EligibilityRequest(@NotNull @Size(max=5000) List<@NotNull @Positive Long> voterIds) {}
