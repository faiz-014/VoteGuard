package com.voteguard.service;

import com.voteguard.config.JwtConfig;
import com.voteguard.dto.TokenResponse;
import com.voteguard.dto.UserSummary;
import com.voteguard.entity.*;
import com.voteguard.enums.ApprovalStatus;
import com.voteguard.enums.ChallengePurpose;
import com.voteguard.exception.ApiException;
import com.voteguard.repository.*;
import com.voteguard.security.TokenSupport;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class JwtSessionService {
    private final JwtEncoder encoder;
    private final AuthSessionRepository sessions;
    private final AuthCredentialRepository credentials;
    private final UserAccountRepository users;

    public JwtSessionService(JwtEncoder encoder, AuthSessionRepository sessions,
                             AuthCredentialRepository credentials, UserAccountRepository users) {
        this.encoder = encoder;
        this.sessions = sessions;
        this.credentials = credentials;
        this.users = users;
    }

    // Internal: only called after the real TOTP verifier consumes a fresh LOGIN challenge.
    @Transactional(propagation = Propagation.MANDATORY)
    public TokenResponse issueAfterVerifiedLogin(UserAccount user, AuthCredential credential, AuthChallenge challenge) {
        requireVerifiedChallenge(user, credential, challenge);
        return issueToken(user, List.of("pwd", "otp"));
    }

    // Internal: only called after the recovery verifier consumes a code and its LOGIN challenge.
    @Transactional(propagation = Propagation.MANDATORY)
    public TokenResponse issueAfterVerifiedRecovery(UserAccount user, AuthCredential credential,
                                                    AuthChallenge challenge, RecoveryCode recovery) {
        requireVerifiedChallenge(user, credential, challenge);
        if (recovery.getUsedAt() == null || !Objects.equals(recovery.getUsedAt(), challenge.getConsumedAt())
                || !Objects.equals(recovery.getUser().getId(), user.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "SECOND_FACTOR_REQUIRED", "Recovery verification is required.");
        }
        return issueToken(user, List.of("pwd", "recovery"));
    }

    private void requireVerifiedChallenge(UserAccount user, AuthCredential credential, AuthChallenge challenge) {
        LocalDateTime nowUtc = LocalDateTime.now(ZoneOffset.UTC);
        if (!credential.isTotpEnabled() || credential.getLastTotpStep() == null
                || challenge.getPurpose() != ChallengePurpose.LOGIN
                || challenge.getConsumedAt() == null || challenge.getConsumedAt().isAfter(nowUtc)
                || challenge.getConsumedAt().isBefore(nowUtc.minusSeconds(30))
                || !challenge.getExpiresAt().isAfter(challenge.getConsumedAt())
                || !Objects.equals(challenge.getUser().getId(), user.getId())
                || !Objects.equals(credential.getUserId(), user.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "SECOND_FACTOR_REQUIRED", "Two-factor verification is required.");
        }
    }

    private TokenResponse issueToken(UserAccount user, List<String> methods) {
        Instant now = Instant.now();
        Instant expiry = now.plusSeconds(3600);
        String jti = TokenSupport.randomToken();
        AuthSession session = new AuthSession();
        session.setUser(user);
        session.setJtiHash(TokenSupport.sha256(jti));
        session.setExpiresAt(LocalDateTime.ofInstant(expiry, ZoneOffset.UTC));
        sessions.save(session);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(JwtConfig.ISSUER).audience(List.of(JwtConfig.AUDIENCE))
                .subject(user.getId().toString()).id(jti).issuedAt(now).expiresAt(expiry)
                .claim("amr", methods).build();
        String token = encoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new TokenResponse("Bearer", token, expiry, UserSummary.from(user, true));
    }

    // Used only after the resource server has validated the cryptographic JWT signature.
    @Transactional(readOnly = true)
    public JwtAuthenticationToken authenticate(Jwt jwt) {
        List<String> amr = jwt.getClaimAsStringList("amr");
        if (jwt.getId() == null || jwt.getSubject() == null || jwt.getExpiresAt() == null
                || !jwt.getExpiresAt().isAfter(Instant.now())
                || amr == null || !amr.contains("pwd") || !(amr.contains("otp") || amr.contains("recovery"))) throw invalid();
        AuthSession session = sessions.findByJtiHash(TokenSupport.sha256(jwt.getId())).orElseThrow(this::invalid);
        if (session.getRevokedAt() != null || !session.getExpiresAt().isAfter(LocalDateTime.now(ZoneOffset.UTC))) throw invalid();
        UserAccount user = session.getUser();
        if (!user.getId().toString().equals(jwt.getSubject())) throw invalid();
        AuthCredential credential = credentials.findById(user.getId()).orElseThrow(this::invalid);
        if (!credential.isTotpEnabled()) throw invalid();
        // Derive roles from current database state, not from a client-supplied role or stale JWT claim.
        List<GrantedAuthority> authorities = user.getApprovalStatus() == ApprovalStatus.APPROVED
                ? List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())) : List.of();
        return new JwtAuthenticationToken(jwt, authorities, user.getId().toString());
    }

    @Transactional(readOnly = true)
    public UserSummary profile(Jwt jwt) {
        UserAccount user = users.findById(Long.valueOf(jwt.getSubject())).orElseThrow(this::invalid);
        AuthCredential credential = credentials.findById(user.getId()).orElseThrow(this::invalid);
        return UserSummary.from(user, credential.isTotpEnabled());
    }

    @Transactional
    public void logout(Jwt jwt) {
        sessions.findByJtiHash(TokenSupport.sha256(jwt.getId())).ifPresent(session -> {
            if (session.getRevokedAt() == null) session.setRevokedAt(LocalDateTime.now(ZoneOffset.UTC));
        });
    }

    private OAuth2AuthenticationException invalid() {
        return new OAuth2AuthenticationException(new OAuth2Error("invalid_token"));
    }
}
