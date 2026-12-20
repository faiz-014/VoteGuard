package com.voteguard.config;

import com.voteguard.service.AdminBootstrapService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AdminBootstrapConfig {
    @Bean
    ApplicationRunner firstAdmin(AdminBootstrapService service,
            @Value("${voteguard.bootstrap.admin-email}") String email,
            @Value("${voteguard.bootstrap.admin-password}") String password,
            @Value("${voteguard.bootstrap.admin-name}") String name) {
        return args -> service.initialize(email, password, name);
    }
}
