package com.voteguard.controller;
import com.voteguard.dto.*;
import com.voteguard.enums.ApprovalStatus;
import com.voteguard.service.*;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService admin;private final ElectionService elections;
    public AdminController(AdminService admin,ElectionService elections){this.admin=admin;this.elections=elections;}
    private Long id(Jwt jwt){return Long.valueOf(jwt.getSubject());}
    @GetMapping("/dashboard")
    public ApiResponse<AdminDashboard> dashboard(@AuthenticationPrincipal Jwt jwt){return ApiResponse.ok("Administrator dashboard",admin.dashboard(id(jwt)));}
    @GetMapping("/voters")
    public ApiResponse<List<UserSummary>> voters(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="") String search,@RequestParam(required=false) ApprovalStatus status){
        return ApiResponse.ok("Voters",admin.voters(id(jwt),search,status));}
    @PatchMapping("/voters/{id}/status")
    public ApiResponse<UserSummary> status(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody VoterStatusRequest body){
        return ApiResponse.ok("Voter status updated",admin.changeStatus(id(jwt),id,body));}
    @GetMapping("/elections")
    public ApiResponse<List<ElectionSummary>> elections(@AuthenticationPrincipal Jwt jwt){return ApiResponse.ok("Elections",elections.adminElections(id(jwt)));}
    @GetMapping("/elections/{id}")
    public ApiResponse<ElectionSummary> election(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return ApiResponse.ok("Election",elections.adminElection(id(jwt),id));}
    @PostMapping("/elections")
    public ResponseEntity<ApiResponse<ElectionSummary>> create(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody CreateElectionRequest body){
        return ResponseEntity.status(201).body(ApiResponse.ok("Draft election created",elections.create(id(jwt),body)));}
    @PutMapping("/elections/{id}")
    public ApiResponse<ElectionSummary> update(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody CreateElectionRequest body){
        return ApiResponse.ok("Election updated",elections.update(id(jwt),id,body));}
    @DeleteMapping("/elections/{id}")
    public ApiResponse<Void> delete(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){elections.delete(id(jwt),id);return ApiResponse.ok("Draft election deleted",null);}
    @PostMapping("/elections/{id}/schedule")
    public ApiResponse<ElectionSummary> schedule(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return ApiResponse.ok("Election scheduled",elections.schedule(id(jwt),id));}
    @PostMapping("/elections/{id}/unschedule")
    public ApiResponse<ElectionSummary> unschedule(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return ApiResponse.ok("Election returned to draft",elections.unschedule(id(jwt),id));}
    @PostMapping("/elections/{id}/close")
    public ApiResponse<ElectionSummary> close(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return ApiResponse.ok("Voting closed",elections.close(id(jwt),id));}
    @GetMapping("/elections/{id}/candidates")
    public ApiResponse<List<CandidateSummary>> candidates(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return ApiResponse.ok("Candidates",elections.adminCandidates(id(jwt),id));}
    @PostMapping("/elections/{id}/candidates")
    public ResponseEntity<ApiResponse<CandidateSummary>> addCandidate(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody CandidateRequest body){
        return ResponseEntity.status(201).body(ApiResponse.ok("Candidate added",elections.addCandidate(id(jwt),id,body)));}
    @PutMapping("/candidates/{id}")
    public ApiResponse<CandidateSummary> editCandidate(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody CandidateRequest body){
        return ApiResponse.ok("Candidate updated",elections.updateCandidate(id(jwt),id,body));}
    @DeleteMapping("/candidates/{id}")
    public ApiResponse<Void> deleteCandidate(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){
        elections.deleteCandidate(id(jwt),id);return ApiResponse.ok("Candidate deleted",null);}
    @PostMapping(value="/candidates/{id}/photo",consumes="multipart/form-data")
    public ApiResponse<CandidateSummary> photo(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestParam("file") MultipartFile file){
        return ApiResponse.ok("Photo uploaded",elections.uploadPhoto(id(jwt),id,file));}
    @GetMapping("/elections/{id}/eligibility")
    public ApiResponse<EligibilityResponse> eligibility(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){
        return ApiResponse.ok("Eligibility",elections.adminEligibility(id(jwt),id));}
    @PutMapping("/elections/{id}/eligibility")
    public ApiResponse<EligibilityResponse> setEligibility(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody EligibilityRequest body){
        return ApiResponse.ok("Eligibility updated",elections.setEligibility(id(jwt),id,body));}
    @GetMapping("/elections/{id}/statistics")
    public ApiResponse<ElectionStatistics> statistics(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){
        return ApiResponse.ok("Turnout statistics",elections.statistics(id(jwt),id));}
    @GetMapping("/elections/{id}/results")
    public ApiResponse<ElectionResults> results(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return ApiResponse.ok("Final results",elections.adminResults(id(jwt),id));}
    @PostMapping("/elections/{id}/publish")
    public ApiResponse<ElectionResults> publish(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return ApiResponse.ok("Results published",elections.publish(id(jwt),id));}
    @GetMapping("/audit-logs")
    public ApiResponse<PageResponse<AuditEntry>> logs(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="50") int size){
        return ApiResponse.ok("Audit logs",admin.auditLogs(id(jwt),page,size));}
}
