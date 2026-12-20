package com.voteguard.service;

import com.voteguard.entity.*;
import com.voteguard.enums.*;
import com.voteguard.repository.*;
import com.voteguard.security.PasswordPolicy;
import jakarta.validation.Validator;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminBootstrapService {
    private static final Logger LOG = LoggerFactory.getLogger(AdminBootstrapService.class);
    private final UserAccountRepository users;
    private final AuthCredentialRepository credentials;
    private final AuditLogRepository audit;
    private final PasswordEncoder encoder;
    private final Validator validator;

    public AdminBootstrapService(UserAccountRepository users, AuthCredentialRepository credentials,
                                 AuditLogRepository audit, PasswordEncoder encoder, Validator validator) {
        this.users = users;
        this.credentials = credentials;
        this.audit = audit;
        this.encoder = encoder;
        this.validator = validator;
    }

    @Transactional
    public void initialize(String email, String password, String name) {
        if (email.isBlank() && password.isEmpty()) return;
        if (email.isBlank() || password.isEmpty()) {
            throw new IllegalStateException("First-admin setup requires both admin email and password.");
        }
        String normalized = AuthService.normalizeEmail(email);
        AdminIdentity identity = new AdminIdentity(normalized, name.trim());
        if (!validator.validate(identity).isEmpty()) throw new IllegalStateException("Invalid first-admin identity.");
        PasswordPolicy.requireNewPassword(password);
        UserAccount existing = users.findByEmailIgnoreCase(normalized).orElse(null);
        if (existing != null && existing.getRole() == Role.ADMIN) {
            // Never overwrite an existing admin password, role, approval or TOTP configuration.
            LOG.info("Administrator account already exists; credentials were not changed.");
            return;
        }
        if (existing != null || users.existsByRole(Role.ADMIN)) {
            throw new IllegalStateException("First-admin setup refused: an account or administrator already exists.");
        }
        UserAccount admin = new UserAccount();
        admin.setFullName(identity.name());
        admin.setEmail(identity.email());
        admin.setRole(Role.ADMIN);
        admin.setApprovalStatus(ApprovalStatus.APPROVED);
        admin = users.saveAndFlush(admin);
        AuthCredential credential = new AuthCredential();
        credential.setUser(admin);
        credential.setPasswordHash(encoder.encode(password));
        credential.setTotpEnabled(false);
        credentials.saveAndFlush(credential);
        AuditLog event = new AuditLog();
        event.setActor(admin);
        event.setAction("ADMIN_INITIALIZED");
        event.setTargetType("USER");
        event.setTargetId(admin.getId().toString());
        event.setDetail("Initial administrator account created.");
        audit.save(event);
        LOG.info("Initial administrator created; TOTP enrollment is still required.");
    }

    private record AdminIdentity(@NotBlank @Email @Size(max = 254) String email,
                                 @NotBlank @Size(max = 100) String name) {}
}
