package com.voteguard.service;

import com.voteguard.dto.*;
import com.voteguard.entity.*;
import com.voteguard.enums.*;
import com.voteguard.exception.ApiException;
import com.voteguard.repository.*;
import com.voteguard.security.AuthRateLimiter;
import com.voteguard.security.PasswordPolicy;
import com.voteguard.security.TokenSupport;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final UserAccountRepository users;
    private final AuthCredentialRepository credentials;
    private final AuditLogRepository audit;
    private final PasswordEncoder encoder;
    private final AuthChallengeService challenges;
    private final AuthRateLimiter limiter;
    private final String dummyHash;

    public AuthService(UserAccountRepository users, AuthCredentialRepository credentials,
                       AuditLogRepository audit, PasswordEncoder encoder,
                       AuthChallengeService challenges, AuthRateLimiter limiter) {
        this.users = users;
        this.credentials = credentials;
        this.audit = audit;
        this.encoder = encoder;
        this.challenges = challenges;
        this.limiter = limiter;
        this.dummyHash = encoder.encode(TokenSupport.randomToken());
    }

    @Transactional
    public AuthStepResponse register(RegisterRequest request, String address) {
        limiter.registration(address);
        PasswordPolicy.requireNewPassword(request.password());
        if (!request.password().equals(request.confirmPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_MISMATCH", "Passwords do not match.");
        }
        String email = normalizeEmail(request.email());
        String studentId = request.studentId().trim().toUpperCase(Locale.ROOT);
        if (users.existsByEmailIgnoreCase(email) || users.existsByStudentIdIgnoreCase(studentId)) {
            throw new ApiException(HttpStatus.CONFLICT, "ACCOUNT_EXISTS", "Email or student ID is already registered.");
        }
        UserAccount user = new UserAccount();
        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setStudentId(studentId);
        user.setRole(Role.VOTER);
        user.setApprovalStatus(ApprovalStatus.PENDING);
        user = users.saveAndFlush(user);
        AuthCredential credential = new AuthCredential();
        credential.setUser(user);
        credential.setPasswordHash(encoder.encode(request.password()));
        credential.setTotpEnabled(false);
        credentials.saveAndFlush(credential);
        log(user, "VOTER_REGISTERED", "Voter account created.");
        return challenges.create(user, ChallengePurpose.ENROLLMENT);
    }

    @Transactional
    public AuthStepResponse login(LoginRequest request, String address) {
        String email = normalizeEmail(request.email());
        limiter.login(email, address);
        if (!PasswordPolicy.acceptableInput(request.password())) throw invalidCredentials();
        UserAccount user = users.findByEmailIgnoreCase(email).orElse(null);
        AuthCredential credential = user == null ? null : credentials.findById(user.getId()).orElse(null);
        // Do the same BCrypt check for a missing account, without revealing account existence.
        boolean matches = encoder.matches(request.password(), credential == null ? dummyHash : credential.getPasswordHash());
        if (!matches || user == null || credential == null) throw invalidCredentials();
        log(user, "PASSWORD_VERIFIED", "Password verified; awaiting second factor.");
        return challenges.create(user, credential.isTotpEnabled()
                ? ChallengePurpose.LOGIN : ChallengePurpose.ENROLLMENT);
    }

    static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private ApiException invalidCredentials() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    private void log(UserAccount user, String action, String detail) {
        AuditLog log = new AuditLog();
        log.setActor(user);
        log.setAction(action);
        log.setTargetType("USER");
        log.setTargetId(String.valueOf(user.getId()));
        log.setDetail(detail);
        audit.save(log);
    }
}
