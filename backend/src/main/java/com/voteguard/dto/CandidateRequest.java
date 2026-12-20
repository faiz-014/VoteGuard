package com.voteguard.dto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
public record CandidateRequest(@NotBlank @Size(max=100) String fullName,
                               @NotBlank @Size(max=120) String designation,
                               @NotBlank @Size(max=1500) String biography) {}
