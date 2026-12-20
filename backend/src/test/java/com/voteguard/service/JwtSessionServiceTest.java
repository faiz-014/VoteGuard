package com.voteguard.service;

import com.voteguard.entity.*;
import com.voteguard.enums.*;
import com.voteguard.exception.ApiException;
import com.voteguard.repository.*;
import com.voteguard.security.TokenSupport;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class JwtSessionServiceTest {
    private final JwtEncoder encoder = mock(JwtEncoder.class);
    private final AuthSessionRepository sessions = mock(AuthSessionRepository.class);
    private final AuthCredentialRepository credentials = mock(AuthCredentialRepository.class);
    private final UserAccountRepository users = mock(UserAccountRepository.class);
    private final JwtSessionService service = new JwtSessionService(encoder, sessions, credentials, users);
    private final UserAccount user = new UserAccount();
    private final AuthCredential credential = new AuthCredential();
    private final AuthSession session = new AuthSession();

    @BeforeEach void fixture() {
        ReflectionTestUtils.setField(user, "id", 7L);
        user.setRole(Role.VOTER);
        user.setApprovalStatus(ApprovalStatus.APPROVED);
        credential.setUser(user);
        credential.setTotpEnabled(true);
        session.setUser(user);
        session.setExpiresAt(LocalDateTime.now(ZoneOffset.UTC).plusMinutes(10));
        when(sessions.findByJtiHash(TokenSupport.sha256("test-session"))).thenReturn(Optional.of(session));
        when(credentials.findById(7L)).thenReturn(Optional.of(credential));
    }

    private Jwt token(List<String> methods) {
        Instant now = Instant.now();
        return new Jwt("unit-test-token", now, now.plusSeconds(900),
                Map.of("alg", "HS256"), Map.of("sub", "7", "jti", "test-session", "amr", methods));
    }

    @Test void approvedVoterHasVoterRoleButNotAdminRole() {
        var authentication = service.authenticate(token(List.of("pwd", "otp")));
        assertTrue(authentication.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_VOTER")));
        assertTrue(authentication.getAuthorities().stream().noneMatch(a -> a.getAuthority().equals("ROLE_ADMIN")));
    }

    @Test void pendingVoterHasNoBusinessRole() {
        user.setApprovalStatus(ApprovalStatus.PENDING);
        assertTrue(service.authenticate(token(List.of("pwd", "otp"))).getAuthorities().isEmpty());
    }

    @Test void refusesPasswordOnlyAndRevokedSessions() {
        assertThrows(OAuth2AuthenticationException.class, () -> service.authenticate(token(List.of("pwd"))));
        service.logout(token(List.of("pwd", "otp")));
        assertNotNull(session.getRevokedAt());
        assertThrows(OAuth2AuthenticationException.class, () -> service.authenticate(token(List.of("pwd", "otp"))));
    }

    @Test void cannotIssueBeforeVerifiedLogin() {
        credential.setTotpEnabled(false);
        AuthChallenge challenge = new AuthChallenge();
        challenge.setPurpose(ChallengePurpose.ENROLLMENT);
        assertThrows(ApiException.class, () -> service.issueAfterVerifiedLogin(user, credential, challenge));
        verifyNoInteractions(encoder);
        verify(sessions, never()).save(any());
    }
}
