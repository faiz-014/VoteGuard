package com.voteguard.dto;
import com.voteguard.entity.Election;
import com.voteguard.enums.ElectionStatus;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

public record ElectionSummary(Long id, String title, String description,
                              Instant startAt, Instant endAt, ElectionStatus status) {
    public static ElectionSummary from(Election election, LocalDateTime nowUtc) {
        return new ElectionSummary(election.getId(), election.getTitle(), election.getDescription(),
                election.getStartAt().toInstant(ZoneOffset.UTC),
                election.getEndAt().toInstant(ZoneOffset.UTC), election.statusAt(nowUtc));
    }
}
