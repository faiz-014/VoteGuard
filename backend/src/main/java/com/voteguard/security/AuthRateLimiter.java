package com.voteguard.security;

import com.voteguard.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import java.util.HashMap;
import java.util.Map;

@Component
public class AuthRateLimiter {
    private static final long WINDOW_MS = 60_000L;
    private static final int MAX_KEYS = 10_000;
    private final Map<String, Window> windows = new HashMap<>();

    public synchronized void login(String email, String address) {
        check("login-ip:" + address, 30);
        check("login-email:" + TokenSupport.sha256(email), 5);
    }

    public synchronized void registration(String address) {
        check("register-ip:" + address, 10);
    }

    public synchronized void secondFactor(Long userId, String address) {
        check("factor-ip:" + address, 60);
        check("factor-user:" + userId, 10);
    }

    private void check(String key, int limit) {
        long now = System.currentTimeMillis();
        windows.entrySet().removeIf(entry -> entry.getValue().expiresAt <= now);
        Window window = windows.get(key);
        if (window == null) {
            if (windows.size() >= MAX_KEYS) throw limited();
            window = new Window(now + WINDOW_MS);
            windows.put(key, window);
        }
        if (window.count >= limit) throw limited();
        window.count++;
    }

    private ApiException limited() {
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED",
                "Too many requests. Try again in about one minute.");
    }

    private static final class Window {
        final long expiresAt;
        int count;
        Window(long expiresAt) { this.expiresAt = expiresAt; }
    }
}
