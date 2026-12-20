package com.voteguard.dto;
import com.voteguard.entity.AuditLog;
import java.time.Instant;
import java.time.ZoneOffset;
public record AuditEntry(Long id, Long actorId, String actorName, String action,
                         String targetType, String targetId, String detail, Instant createdAt) {
    public static AuditEntry from(AuditLog log) {
        return new AuditEntry(log.getId(), log.getActor()==null?null:log.getActor().getId(),
                log.getActor()==null?"System":log.getActor().getFullName(), log.getAction(), log.getTargetType(),
                log.getTargetId(), log.getDetail(), log.getCreatedAt().toInstant(ZoneOffset.UTC));
    }
}
