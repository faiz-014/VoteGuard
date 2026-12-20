package com.voteguard.service;

import com.voteguard.dto.*;
import com.voteguard.entity.*;
import com.voteguard.enums.ChallengePurpose;
import com.voteguard.exception.ApiException;
import com.voteguard.exception.SecondFactorRejectedException;
import com.voteguard.repository.*;
import com.voteguard.security.*;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalLong;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TwoFactorService {
    private static final int MAX_ATTEMPTS = 5;
    private final AuthChallengeRepository challenges;
    private final AuthCredentialRepository credentials;
    private final RecoveryCodeRepository recoveryCodes;
    private final AuditLogRepository audit;
    private final TotpEngine totp;
    private final TotpSecretCipher cipher;
    private final TotpQr qr;
    private final JwtSessionService sessions;
    private final AuthRateLimiter limiter;

    public TwoFactorService(AuthChallengeRepository challenges, AuthCredentialRepository credentials,
                            RecoveryCodeRepository recoveryCodes, AuditLogRepository audit, TotpEngine totp,
                            TotpSecretCipher cipher, TotpQr qr, JwtSessionService sessions, AuthRateLimiter limiter) {
        this.challenges = challenges;
        this.credentials = credentials;
        this.recoveryCodes = recoveryCodes;
        this.audit = audit;
        this.totp = totp;
        this.cipher = cipher;
        this.qr = qr;
        this.sessions = sessions;
        this.limiter = limiter;
    }

    @Transactional
    public TotpSetupResponse setup(TotpSetupRequest request) {
        LockedFactor locked = lock(request.challengeToken(), ChallengePurpose.ENROLLMENT);
        AuthCredential credential = locked.credential();
        if (credential.isTotpEnabled()) throw invalidChallenge();
        Long userId = locked.user().getId();
        // Repeated setup calls reuse the same pending secret so an already scanned QR remains valid.
        if (credential.getTotpSecretEncrypted() == null) {
            credential.setTotpSecretEncrypted(cipher.encrypt(totp.generateSecret(), userId));
        }
        String secret = cipher.decrypt(credential.getTotpSecretEncrypted(), userId);
        String uri = qr.uri(locked.user().getEmail(), secret);
        return new TotpSetupResponse(secret, qr.dataUrl(uri), uri, locked.user().getEmail(),
                locked.challenge().getExpiresAt().toInstant(ZoneOffset.UTC));
    }

    @Transactional(noRollbackFor = SecondFactorRejectedException.class)
    public TotpEnabledResponse enable(OtpVerificationRequest request, String address) {
        LockedFactor locked = lock(request.challengeToken(), ChallengePurpose.ENROLLMENT);
        limiter.secondFactor(locked.user().getId(), address);
        AuthCredential credential = locked.credential();
        if (credential.isTotpEnabled()) throw invalidChallenge();
        if (credential.getTotpSecretEncrypted() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "TOTP_SETUP_REQUIRED", "Set up your authenticator first.");
        }
        long matchedStep = verifyCode(locked, request.code());
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        if (!locked.challenge().getExpiresAt().isAfter(now)) throw invalidChallenge();
        credential.setLastTotpStep(matchedStep);
        credential.setTotpEnabled(true);
        locked.challenge().setConsumedAt(now);

        List<String> rawCodes = new ArrayList<>();
        for (int i = 0; i < RecoveryCodeSupport.CODE_COUNT; i++) {
            String raw = RecoveryCodeSupport.generate();
            RecoveryCode recovery = new RecoveryCode();
            recovery.setUser(locked.user());
            recovery.setCodeHash(RecoveryCodeSupport.hash(raw));
            recoveryCodes.save(recovery);
            rawCodes.add(raw);
        }
        log(locked.user(), "TOTP_ENABLED", "Authenticator enabled.");
        return new TotpEnabledResponse(true, "LOGIN", locked.user().getApprovalStatus(), List.copyOf(rawCodes));
    }

    @Transactional(noRollbackFor = SecondFactorRejectedException.class)
    public TokenResponse verify(OtpVerificationRequest request, String address) {
        LockedFactor locked = lock(request.challengeToken(), ChallengePurpose.LOGIN);
        limiter.secondFactor(locked.user().getId(), address);
        requireEnabled(locked.credential());
        long matchedStep = verifyCode(locked, request.code());
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        if (!locked.challenge().getExpiresAt().isAfter(now)) throw invalidChallenge();
        locked.credential().setLastTotpStep(matchedStep);
        locked.challenge().setConsumedAt(now);
        log(locked.user(), "TOTP_LOGIN_VERIFIED", "Second-factor authentication verified.");
        return sessions.issueAfterVerifiedLogin(locked.user(), locked.credential(), locked.challenge());
    }

    @Transactional(noRollbackFor = SecondFactorRejectedException.class)
    public TokenResponse recover(RecoveryRequest request, String address) {
        LockedFactor locked = lock(request.challengeToken(), ChallengePurpose.LOGIN);
        limiter.secondFactor(locked.user().getId(), address);
        requireEnabled(locked.credential());
        String hash = RecoveryCodeSupport.hash(request.recoveryCode());
        // The credential row lock serializes recovery use and TOTP checks for this user,
        // including attempts using different challenges.
        RecoveryCode match = recoveryCodes.findUnusedForUpdate(locked.user().getId()).stream()
                .filter(code -> RecoveryCodeSupport.matches(hash, code.getCodeHash()))
                .findFirst().orElse(null);
        if (match == null) throw reject(locked, "Invalid or previously used recovery code.");
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        if (!locked.challenge().getExpiresAt().isAfter(now)) throw invalidChallenge();
        match.setUsedAt(now);
        locked.challenge().setConsumedAt(now);
        log(locked.user(), "RECOVERY_LOGIN_VERIFIED", "Single-use recovery code verified.");
        return sessions.issueAfterVerifiedRecovery(locked.user(), locked.credential(), locked.challenge(), match);
    }

    private LockedFactor lock(String raw, ChallengePurpose purpose) {
        AuthChallenge challenge = challenges.findByHashForUpdate(TokenSupport.sha256(raw))
                .orElseThrow(this::invalidChallenge);
        if (challenge.getPurpose() != purpose) throw invalidChallenge();
        // Lock challenge first, then the user's credential. Both locks are held until transaction completes.
        UserAccount user = challenge.getUser();
        AuthCredential credential = credentials.findForUpdate(user.getId()).orElseThrow(this::invalidChallenge);
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        if (challenge.getFailedAttempts() >= MAX_ATTEMPTS) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_ATTEMPTS_EXCEEDED",
                    "Too many failed attempts. Start a new login.");
        }
        if (challenge.getConsumedAt() != null || !challenge.getExpiresAt().isAfter(now)) throw invalidChallenge();
        return new LockedFactor(challenge, credential, user);
    }

    private long verifyCode(LockedFactor locked, String code) {
        AuthCredential credential = locked.credential();
        String secret = cipher.decrypt(credential.getTotpSecretEncrypted(), locked.user().getId());
        OptionalLong step = totp.matchingStep(secret, code, Instant.now());
        if (step.isEmpty() || !totp.notReplayed(step.getAsLong(), credential.getLastTotpStep())) {
            throw reject(locked, "Invalid or already used OTP. Try the next authenticator code.");
        }
        return step.getAsLong();
    }

    private SecondFactorRejectedException reject(LockedFactor locked, String message) {
        AuthChallenge challenge = locked.challenge();
        int attempts = challenge.getFailedAttempts() + 1;
        challenge.setFailedAttempts(attempts);
        if (attempts >= MAX_ATTEMPTS) {
            challenge.setConsumedAt(LocalDateTime.now(ZoneOffset.UTC));
            return new SecondFactorRejectedException(HttpStatus.TOO_MANY_REQUESTS,
                    "OTP_ATTEMPTS_EXCEEDED", "Too many failed attempts. Start a new login.");
        }
        return new SecondFactorRejectedException(HttpStatus.UNAUTHORIZED, "SECOND_FACTOR_REJECTED",
                message + " Attempts remaining: " + (MAX_ATTEMPTS - attempts) + ".");
    }

    private void requireEnabled(AuthCredential credential) {
        if (!credential.isTotpEnabled() || credential.getTotpSecretEncrypted() == null) throw invalidChallenge();
    }

    private ApiException invalidChallenge() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CHALLENGE",
                "Challenge expired, already used or invalid. Start a new login.");
    }

    private void log(UserAccount user, String action, String detail) {
        AuditLog event = new AuditLog();
        event.setActor(user);
        event.setAction(action);
        event.setTargetType("USER");
        event.setTargetId(user.getId().toString());
        event.setDetail(detail);
        audit.save(event);
    }

    private record LockedFactor(AuthChallenge challenge, AuthCredential credential, UserAccount user) {}
}
