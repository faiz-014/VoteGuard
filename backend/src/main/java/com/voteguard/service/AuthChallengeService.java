package com.voteguard.service;

import com.voteguard.dto.AuthStepResponse;
import com.voteguard.entity.AuthChallenge;
import com.voteguard.entity.UserAccount;
import com.voteguard.enums.ChallengePurpose;
import com.voteguard.repository.AuthChallengeRepository;
import com.voteguard.security.TokenSupport;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthChallengeService {
    private final AuthChallengeRepository challenges;

    public AuthChallengeService(AuthChallengeRepository challenges) {
        this.challenges = challenges;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public AuthStepResponse create(UserAccount user, ChallengePurpose purpose) {
        Instant expiry = Instant.now().plusSeconds(300);
        String raw = TokenSupport.randomToken();
        AuthChallenge challenge = new AuthChallenge();
        challenge.setUser(user);
        challenge.setTokenHash(TokenSupport.sha256(raw));
        challenge.setPurpose(purpose);
        challenge.setExpiresAt(LocalDateTime.ofInstant(expiry, ZoneOffset.UTC));
        challenge.setFailedAttempts(0);
        challenges.save(challenge);
        String next = purpose == ChallengePurpose.ENROLLMENT ? "TOTP_ENROLLMENT" : "TOTP_VERIFICATION";
        return new AuthStepResponse(next, raw, expiry, user.getApprovalStatus());
    }
}
