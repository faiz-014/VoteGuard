package com.voteguard.service;
import com.voteguard.entity.UserAccount;
import com.voteguard.enums.*;
import com.voteguard.exception.ApiException;
import com.voteguard.repository.UserAccountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
@Service
public class ActorService {
    private final UserAccountRepository users;
    public ActorService(UserAccountRepository users){this.users=users;}
    public UserAccount require(Long userId, Role role) {
        UserAccount user=users.findById(userId).orElseThrow(this::forbidden);
        if(user.getRole()!=role || user.getApprovalStatus()!=ApprovalStatus.APPROVED) throw forbidden();
        return user;
    }
    public ApiException forbidden(){return new ApiException(HttpStatus.FORBIDDEN,"FORBIDDEN","Access denied.");}
}
