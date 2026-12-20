package com.voteguard.dto;
import com.voteguard.entity.UserAccount;
import com.voteguard.enums.Role;
import com.voteguard.enums.ApprovalStatus;

public record UserSummary(Long id, String fullName, String email, String studentId,
                          Role role, ApprovalStatus approvalStatus, boolean twoFactorEnabled) {
    public static UserSummary from(UserAccount user, boolean twoFactorEnabled) {
        return new UserSummary(user.getId(), user.getFullName(), user.getEmail(), user.getStudentId(),
                user.getRole(), user.getApprovalStatus(), twoFactorEnabled);
    }
}
