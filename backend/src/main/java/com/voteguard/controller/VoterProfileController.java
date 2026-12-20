package com.voteguard.controller;

import com.voteguard.dto.*;
import com.voteguard.service.JwtSessionService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/voter")
public class VoterProfileController {
    private final JwtSessionService sessions;
    public VoterProfileController(JwtSessionService sessions) { this.sessions = sessions; }

    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<UserSummary>> profile(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Voter profile", sessions.profile(jwt)));
    }
}
