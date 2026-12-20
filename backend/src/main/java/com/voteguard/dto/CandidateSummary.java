package com.voteguard.dto;
import com.voteguard.entity.Candidate;
public record CandidateSummary(Long id, String fullName, String designation,
                               String biography, String photoPath) {
    public static CandidateSummary from(Candidate candidate) {
        // Return a protected API URL, never a local filesystem path.
        return new CandidateSummary(candidate.getId(), candidate.getFullName(), candidate.getDesignation(),
                candidate.getBiography(), candidate.getPhotoPath() == null ? null : "/api/candidates/" + candidate.getId() + "/photo");
    }
}
