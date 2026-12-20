package com.voteguard.controller;
import com.voteguard.dto.*;
import com.voteguard.service.ElectionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/voter")
public class VoterController {
    private final ElectionService elections;
    public VoterController(ElectionService elections){this.elections=elections;}
    private Long id(Jwt jwt){return Long.valueOf(jwt.getSubject());}
    @GetMapping("/dashboard")
    public ApiResponse<VoterDashboard> dashboard(@AuthenticationPrincipal Jwt jwt){return ApiResponse.ok("Voter dashboard",elections.voterDashboard(id(jwt)));}
    @GetMapping("/elections")
    public ApiResponse<List<VoterElectionItem>> elections(@AuthenticationPrincipal Jwt jwt){return ApiResponse.ok("Eligible elections",elections.voterElections(id(jwt)));}
    @GetMapping("/elections/{id}")
    public ApiResponse<VoterElectionDetails> detail(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return ApiResponse.ok("Election details",elections.voterElection(id(jwt),id));}
    @PostMapping("/elections/{id}/vote")
    public ResponseEntity<ApiResponse<VoteReceipt>> vote(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody CastVoteRequest body){
        return ResponseEntity.status(201).body(ApiResponse.ok("Vote recorded successfully",elections.vote(id(jwt),id,body)));}
    @GetMapping("/history")
    public ApiResponse<List<ParticipationItem>> history(@AuthenticationPrincipal Jwt jwt){return ApiResponse.ok("Participation history",elections.history(id(jwt)));}
    @GetMapping("/elections/{id}/results")
    public ApiResponse<ElectionResults> results(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){
        return ApiResponse.ok("Published results",elections.voterResults(id(jwt),id));}
}
