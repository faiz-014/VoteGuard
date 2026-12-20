package com.voteguard.dto;

import java.time.Instant;
import java.util.Map;
import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiResponse<T>(
        boolean success, String message, T data, String errorCode,
        Map<String, String> errors, Instant timestamp) {
    public static <T> ApiResponse<T> ok(String message, T data) {
        return new ApiResponse<>(true, message, data, null, null, Instant.now());
    }

    public static ApiResponse<Void> error(String code, String message, Map<String, String> errors) {
        return new ApiResponse<>(false, message, null, code, errors, Instant.now());
    }
}
