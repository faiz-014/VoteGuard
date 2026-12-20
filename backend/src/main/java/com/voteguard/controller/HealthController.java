package com.voteguard.controller;

import com.voteguard.dto.ApiResponse;
import java.util.Map;
import org.springframework.dao.DataAccessException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class HealthController {
    private final JdbcTemplate jdbcTemplate;

    public HealthController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // Public readiness exposes only an aggregate result, not component details.
    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        boolean ready = databaseReady();
        return ResponseEntity.status(ready ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
                .cacheControl(CacheControl.noStore())
                .body(Map.of("status", ready ? "UP" : "DOWN"));
    }

    // SecurityConfig already requires the live approved ADMIN role for /api/admin/**.
    // A DB outage can also prevent session authentication, so a failed request
    // is not evidence of a particular component's status.
    @GetMapping("/admin/system-status")
    public ResponseEntity<ApiResponse<Map<String, String>>> systemStatus() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok("System status.", Map.of(
                        "backend", "UP", "database", databaseReady() ? "UP" : "DOWN")));
    }

    private boolean databaseReady() {
        try {
            return Integer.valueOf(1).equals(jdbcTemplate.queryForObject("SELECT 1", Integer.class));
        } catch (DataAccessException ex) {
            // Never expose exceptions, infrastructure details or credentials.
            return false;
        }
    }
}
