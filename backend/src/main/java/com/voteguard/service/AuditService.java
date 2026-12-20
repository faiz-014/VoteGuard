package com.voteguard.service;
import com.voteguard.entity.*;
import com.voteguard.repository.AuditLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
@Service
public class AuditService {
    private final AuditLogRepository logs;
    public AuditService(AuditLogRepository logs){this.logs=logs;}
    @Transactional(propagation=Propagation.MANDATORY)
    public void record(UserAccount actor,String action,String targetType,Long targetId,String detail){
        AuditLog event=new AuditLog();
        event.setActor(actor);event.setAction(action);event.setTargetType(targetType);
        event.setTargetId(targetId==null?null:targetId.toString());event.setDetail(detail);
        logs.save(event);
    }
}
