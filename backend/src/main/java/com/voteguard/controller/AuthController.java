package com.voteguard.controller;

import com.voteguard.dto.*;
import com.voteguard.service.AuthService;
import com.voteguard.service.JwtSessionService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    private final JwtSessionService sessions;
    public AuthController(AuthService auth, JwtSessionService sessions) {
        this.auth = auth;
        this.sessions = sessions;
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthStepResponse>> register(@Valid @RequestBody RegisterRequest request,
                                                                 HttpServletRequest http) {
        AuthStepResponse step = auth.register(request, http.getRemoteAddr());
        return ResponseEntity.status(201).cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Registration complete. Set up your authenticator.", step));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthStepResponse>> login(@Valid @RequestBody LoginRequest request,
                                                               HttpServletRequest http) {
        AuthStepResponse step = auth.login(request, http.getRemoteAddr());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Password verified. Complete second-factor authentication.", step));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserSummary>> me(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Account profile", sessions.profile(jwt)));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(@AuthenticationPrincipal Jwt jwt) {
        sessions.logout(jwt);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Logged out.", (Void) null));
    }
}
