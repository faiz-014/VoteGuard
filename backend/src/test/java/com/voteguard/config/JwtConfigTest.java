package com.voteguard.config;

import com.voteguard.security.TokenSupport;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.security.SecureRandom;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import static org.junit.jupiter.api.Assertions.*;

class JwtConfigTest {
    private final JwtConfig config = new JwtConfig();

    private SecretKey newKey() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return config.jwtSigningKey(Base64.getEncoder().encodeToString(bytes));
    }

    private String signed(SecretKey key, String audience, Instant expiry) {
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(JwtConfig.ISSUER)
                .audience(List.of(audience)).subject("7").id(TokenSupport.randomToken())
                .issuedAt(expiry.minusSeconds(900)).expiresAt(expiry)
                .claim("amr", List.of("pwd", "otp")).build();
        return config.jwtEncoder(key).encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    @Test void verifiesSignatureIssuerAndAudience() {
        SecretKey key = newKey();
        String token = signed(key, JwtConfig.AUDIENCE, Instant.now().plusSeconds(900));
        assertEquals("7", config.jwtDecoder(key).decode(token).getSubject());
        assertThrows(JwtException.class, () -> config.jwtDecoder(newKey()).decode(token));
        assertThrows(JwtException.class, () -> config.jwtDecoder(key)
                .decode(signed(key, "another-app", Instant.now().plusSeconds(900))));
        assertThrows(JwtException.class, () -> config.jwtDecoder(key)
                .decode(signed(key, JwtConfig.AUDIENCE, Instant.now().minusSeconds(300))));
    }

    @Test void rejectsWeakKey() {
        assertThrows(IllegalStateException.class, () -> config.jwtSigningKey("YQ=="));
    }
}
