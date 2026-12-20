package com.voteguard.service;
import com.voteguard.dto.*;
import com.voteguard.entity.UserAccount;
import com.voteguard.enums.*;
import com.voteguard.exception.ApiException;
import com.voteguard.repository.*;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
@Service
@Transactional(isolation=Isolation.READ_COMMITTED)
public class AdminService {
    private final UserAccountRepository users;private final AuthCredentialRepository credentials;
    private final CandidateRepository candidates;private final AuditLogRepository logs;
    private final ElectionService elections;private final ActorService actors;private final AuditService audit;
    public AdminService(UserAccountRepository users,AuthCredentialRepository credentials,CandidateRepository candidates,
                        AuditLogRepository logs,ElectionService elections,ActorService actors,AuditService audit){
        this.users=users;this.credentials=credentials;this.candidates=candidates;this.logs=logs;
        this.elections=elections;this.actors=actors;this.audit=audit;
    }
    private boolean enabled(UserAccount user){return credentials.findById(user.getId()).map(c->c.isTotpEnabled()).orElse(false);}
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public List<UserSummary> voters(Long adminId,String search,ApprovalStatus status){
        actors.require(adminId,Role.ADMIN);
        String needle=search==null?"":search.trim().toLowerCase(Locale.ROOT);
        return users.findByRoleOrderByIdDesc(Role.VOTER).stream()
                .filter(u->status==null||u.getApprovalStatus()==status)
                .filter(u->needle.isEmpty()||u.getFullName().toLowerCase(Locale.ROOT).contains(needle)
                        ||u.getEmail().toLowerCase(Locale.ROOT).contains(needle)
                        ||Objects.toString(u.getStudentId(),"").toLowerCase(Locale.ROOT).contains(needle))
                .map(u->UserSummary.from(u,enabled(u))).toList();
    }
    public UserSummary changeStatus(Long adminId,Long id,VoterStatusRequest request){
        UserAccount admin=actors.require(adminId,Role.ADMIN);
        UserAccount voter=users.findForUpdate(id).filter(u->u.getRole()==Role.VOTER)
                .orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"VOTER_NOT_FOUND","Voter not found."));
        ApprovalStatus wanted=request.status();
        if(wanted==ApprovalStatus.PENDING)throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_STATUS","Choose APPROVED or REJECTED.");
        if(voter.getApprovalStatus()==wanted)return UserSummary.from(voter,enabled(voter));
        // Finalize registration only, never revoke approved voters during a running election.
        if(voter.getApprovalStatus()!=ApprovalStatus.PENDING)
            throw new ApiException(HttpStatus.CONFLICT,"REGISTRATION_FINALIZED","Registration decision is already final.");
        if(wanted==ApprovalStatus.APPROVED&&!enabled(voter))
            throw new ApiException(HttpStatus.CONFLICT,"TOTP_REQUIRED","Voter must enroll their authenticator before approval.");
        voter.setApprovalStatus(wanted);
        audit.record(admin,wanted==ApprovalStatus.APPROVED?"VOTER_APPROVED":"VOTER_REJECTED","USER",id,"Voter registration decision recorded.");
        return UserSummary.from(voter,enabled(voter));
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public AdminDashboard dashboard(Long adminId){
        actors.require(adminId,Role.ADMIN);
        List<ElectionStatistics> stats=elections.allStatistics(adminId);
        return new AdminDashboard(users.countByRole(Role.VOTER),users.countByRoleAndApprovalStatus(Role.VOTER,ApprovalStatus.APPROVED),
                users.countByRoleAndApprovalStatus(Role.VOTER,ApprovalStatus.PENDING),stats.size(),
                stats.stream().filter(s->s.election().status()==ElectionStatus.ACTIVE).count(),
                stats.stream().filter(s->s.election().status()==ElectionStatus.COMPLETED||s.election().status()==ElectionStatus.RESULTS_PUBLISHED).count(),
                candidates.count(),stats,logs.findTop20ByOrderByCreatedAtDesc().stream().map(AuditEntry::from).toList());
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public PageResponse<AuditEntry> auditLogs(Long adminId,int page,int size){
        actors.require(adminId,Role.ADMIN);
        if(page<0||size<1||size>200)throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_PAGE","Page must be non-negative and size 1 to 200.");
        Page<AuditEntry> result=logs.findAll(PageRequest.of(page,size,Sort.by(Sort.Direction.DESC,"createdAt","id"))).map(AuditEntry::from);
        return new PageResponse<>(result.getContent(),page,size,result.getTotalElements(),result.getTotalPages());
    }
}
