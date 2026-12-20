package com.voteguard.controller;

import com.voteguard.dto.*;
import com.voteguard.service.TwoFactorService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class TwoFactorController {
    private final TwoFactorService service;
    public TwoFactorController(TwoFactorService service) { this.service = service; }

    @PostMapping("/totp/setup")
    public ResponseEntity<ApiResponse<TotpSetupResponse>> setup(@Valid @RequestBody TotpSetupRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Scan the QR code or enter the manual key.", service.setup(request)));
    }

    @PostMapping("/totp/enable")
    public ResponseEntity<ApiResponse<TotpEnabledResponse>> enable(@Valid @RequestBody OtpVerificationRequest request,
                                                                   HttpServletRequest http) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Two-factor authentication enabled. Store your recovery codes securely.",
                        service.enable(request, http.getRemoteAddr())));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<ApiResponse<TokenResponse>> verify(@Valid @RequestBody OtpVerificationRequest request,
                                                             HttpServletRequest http) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Login successful.", service.verify(request, http.getRemoteAddr())));
    }

    @PostMapping("/recover")
    public ResponseEntity<ApiResponse<TokenResponse>> recover(@Valid @RequestBody RecoveryRequest request,
                                                              HttpServletRequest http) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("Login successful using a single-use recovery code.",
                        service.recover(request, http.getRemoteAddr())));
    }
}
