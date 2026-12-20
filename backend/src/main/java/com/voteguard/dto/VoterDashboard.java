package com.voteguard.dto;
import java.util.List;
public record VoterDashboard(UserSummary profile, List<VoterElectionItem> active,
                             List<VoterElectionItem> upcoming, List<VoterElectionItem> completed,
                             List<VoterElectionItem> publishedResults, List<ParticipationItem> history) {}
