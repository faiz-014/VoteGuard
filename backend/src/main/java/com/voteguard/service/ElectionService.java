package com.voteguard.service;

import com.voteguard.dto.*;
import com.voteguard.entity.*;
import com.voteguard.enums.*;
import com.voteguard.exception.ApiException;
import com.voteguard.repository.*;
import com.voteguard.util.ResultMath;
import java.time.*;
import java.util.*;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(isolation=Isolation.READ_COMMITTED)
public class ElectionService {
    private final ElectionRepository elections;
    private final CandidateRepository candidates;
    private final ElectionEligibilityRepository eligibility;
    private final VoterParticipationRepository participation;
    private final BallotRepository ballots;
    private final UserAccountRepository users;
    private final AuthCredentialRepository credentials;
    private final ActorService actors;
    private final AuditService audit;
    private final CandidatePhotoStorage photos;
    private final Clock clock;

    public ElectionService(ElectionRepository elections,CandidateRepository candidates,
                           ElectionEligibilityRepository eligibility,VoterParticipationRepository participation,
                           BallotRepository ballots,UserAccountRepository users,AuthCredentialRepository credentials,
                           ActorService actors,AuditService audit,CandidatePhotoStorage photos,Clock clock){
        this.elections=elections;this.candidates=candidates;this.eligibility=eligibility;
        this.participation=participation;this.ballots=ballots;this.users=users;this.credentials=credentials;
        this.actors=actors;this.audit=audit;this.photos=photos;this.clock=clock;
    }
    private LocalDateTime now(){return LocalDateTime.ofInstant(clock.instant(),ZoneOffset.UTC);}
    private Election get(Long id){return elections.findById(id).orElseThrow(()->missing("Election"));}
    private Election lock(Long id){return elections.findForUpdate(id).orElseThrow(()->missing("Election"));}
    private Candidate candidate(Long id){return candidates.findById(id).orElseThrow(()->missing("Candidate"));}
    private ApiException missing(String type){return new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND",type+" not found.");}
    private ApiException conflict(String code,String message){return new ApiException(HttpStatus.CONFLICT,code,message);}
    private ApiException bad(String code,String message){return new ApiException(HttpStatus.BAD_REQUEST,code,message);}
    private void requireDraft(Election e){
        if(e.getState()!=ElectionState.DRAFT)throw conflict("ELECTION_FROZEN","Only draft elections can be modified. Unschedule an upcoming election first.");
    }
    private ElectionSummary summary(Election e){return ElectionSummary.from(e,now());}
    private void apply(Election e,CreateElectionRequest request){
        LocalDateTime start=LocalDateTime.ofInstant(request.startAt(),ZoneOffset.UTC);
        LocalDateTime end=LocalDateTime.ofInstant(request.endAt(),ZoneOffset.UTC);
        if(!end.isAfter(start))throw bad("INVALID_ELECTION_DATES","End time must be after start time.");
        if(!start.isAfter(now()))throw bad("INVALID_ELECTION_DATES","Start time must be in the future.");
        e.setTitle(request.title().trim());e.setDescription(request.description().trim());
        e.setStartAt(start);e.setEndAt(end);
    }

    public ElectionSummary create(Long adminId,CreateElectionRequest request){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=new Election();
        apply(e,request);e.setCreatedBy(admin);e=elections.saveAndFlush(e);
        audit.record(admin,"ELECTION_CREATED","ELECTION",e.getId(),"Draft election created.");
        return summary(e);
    }
    public ElectionSummary update(Long adminId,Long id,CreateElectionRequest request){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=lock(id);requireDraft(e);
        apply(e,request);if(e.getCreatedBy()==null)e.setCreatedBy(admin);
        audit.record(admin,"ELECTION_UPDATED","ELECTION",id,"Draft election updated.");
        return summary(e);
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public List<ElectionSummary> adminElections(Long adminId){
        actors.require(adminId,Role.ADMIN);LocalDateTime time=now();
        return elections.findAll(Sort.by(Sort.Direction.DESC,"id")).stream().map(e->ElectionSummary.from(e,time)).toList();
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public ElectionSummary adminElection(Long adminId,Long id){actors.require(adminId,Role.ADMIN);return summary(get(id));}
    public void delete(Long adminId,Long id){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=lock(id);requireDraft(e);
        if(participation.countByElection_Id(id)>0||ballots.countByElection_Id(id)>0)
            throw conflict("ELECTION_HAS_VOTES","An election containing votes cannot be deleted.");
        var cs=candidates.findByElection_IdOrderByIdAsc(id);
        cs.forEach(c->photos.removeAfterCommit(c.getPhotoPath()));
        candidates.deleteAll(cs);candidates.flush();
        eligibility.deleteAll(eligibility.findByElection_Id(id));eligibility.flush();
        audit.record(admin,"ELECTION_DELETED","ELECTION",id,"Draft election deleted.");
        elections.delete(e);
    }
    public ElectionSummary schedule(Long adminId,Long id){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=lock(id);requireDraft(e);
        if(!e.getStartAt().isAfter(now())||!e.getEndAt().isAfter(e.getStartAt()))
            throw conflict("INVALID_SCHEDULE","Use a future start time and valid end time.");
        if(candidates.countByElection_Id(id)<2)throw conflict("CANDIDATES_REQUIRED","Add at least two candidates.");
        List<ElectionEligibility> eligible=eligibility.findByElection_Id(id);
        if(eligible.isEmpty())throw conflict("ELIGIBILITY_REQUIRED","Assign at least one approved voter.");
        if(eligible.stream().anyMatch(row->row.getVoter().getRole()!=Role.VOTER||
                row.getVoter().getApprovalStatus()!=ApprovalStatus.APPROVED))
            throw conflict("INVALID_ELIGIBILITY","All eligible voters must be approved.");
        e.setState(ElectionState.SCHEDULED);
        audit.record(admin,"ELECTION_SCHEDULED","ELECTION",id,"Election scheduled.");
        return summary(e);
    }
    public ElectionSummary unschedule(Long adminId,Long id){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=lock(id);
        if(e.statusAt(now())!=ElectionStatus.UPCOMING)throw conflict("ELECTION_FROZEN","Only an upcoming election can be returned to draft.");
        e.setState(ElectionState.DRAFT);
        audit.record(admin,"ELECTION_UNSCHEDULED","ELECTION",id,"Upcoming election returned to draft.");
        return summary(e);
    }
    public ElectionSummary close(Long adminId,Long id){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=lock(id);
        if(e.getState()==ElectionState.CLOSED||e.getState()==ElectionState.RESULTS_PUBLISHED)return summary(e);
        ElectionStatus status=e.statusAt(now());
        if(status!=ElectionStatus.ACTIVE&&status!=ElectionStatus.COMPLETED)
            throw conflict("ELECTION_NOT_STARTED","Only an active or completed election can be closed.");
        e.setClosedAt(now());e.setState(ElectionState.CLOSED);
        audit.record(admin,"ELECTION_CLOSED","ELECTION",id,"Voting closed.");
        return summary(e);
    }

    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public List<CandidateSummary> adminCandidates(Long adminId,Long id){
        actors.require(adminId,Role.ADMIN);get(id);return candidateSummaries(id);
    }
    private List<CandidateSummary> candidateSummaries(Long id){
        return candidates.findByElection_IdOrderByIdAsc(id).stream().map(CandidateSummary::from).toList();
    }
    private void apply(Candidate c,CandidateRequest req){
        c.setFullName(req.fullName().trim());c.setDesignation(req.designation().trim());c.setBiography(req.biography().trim());
    }
    public CandidateSummary addCandidate(Long adminId,Long electionId,CandidateRequest request){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=lock(electionId);requireDraft(e);
        Candidate c=new Candidate();c.setElection(e);apply(c,request);c=candidates.saveAndFlush(c);
        audit.record(admin,"CANDIDATE_ADDED","CANDIDATE",c.getId(),"Candidate added to draft election.");
        return CandidateSummary.from(c);
    }
    private Candidate lockCandidateElection(Long id){
        Long electionId=candidates.findElectionId(id).orElseThrow(()->missing("Candidate"));
        Election e=lock(electionId);requireDraft(e);
        // All candidate writes lock the same election row. Re-read candidate existence after the lock.
        return candidates.findByIdAndElection_Id(id,electionId).orElseThrow(()->missing("Candidate"));
    }
    public CandidateSummary updateCandidate(Long adminId,Long id,CandidateRequest request){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Candidate c=lockCandidateElection(id);apply(c,request);
        audit.record(admin,"CANDIDATE_UPDATED","CANDIDATE",id,"Candidate updated.");
        return CandidateSummary.from(c);
    }
    public void deleteCandidate(Long adminId,Long id){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Candidate c=lockCandidateElection(id);
        photos.removeAfterCommit(c.getPhotoPath());candidates.delete(c);
        audit.record(admin,"CANDIDATE_DELETED","CANDIDATE",id,"Candidate deleted from draft election.");
    }
    public CandidateSummary uploadPhoto(Long adminId,Long id,MultipartFile file){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Candidate c=lockCandidateElection(id);
        String old=c.getPhotoPath();c.setPhotoPath(photos.store(file));photos.removeAfterCommit(old);
        audit.record(admin,"CANDIDATE_PHOTO_UPDATED","CANDIDATE",id,"Candidate photo updated.");
        return CandidateSummary.from(c);
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public byte[] photo(Long actorId,Long candidateId){
        UserAccount actor=users.findById(actorId).orElseThrow(actors::forbidden);
        Candidate c=candidate(candidateId);
        if(actor.getRole()==Role.ADMIN)actors.require(actorId,Role.ADMIN);
        else {actors.require(actorId,Role.VOTER);requireEligible(actorId,c.getElection());}
        return photos.read(c.getPhotoPath());
    }

    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public EligibilityResponse adminEligibility(Long adminId,Long id){
        actors.require(adminId,Role.ADMIN);get(id);return eligibilityResponse(id);
    }
    private EligibilityResponse eligibilityResponse(Long id){
        List<Long> ids=eligibility.findByElection_Id(id).stream().map(row->row.getVoter().getId()).sorted().toList();
        return new EligibilityResponse(id,ids,ids.size());
    }
    public EligibilityResponse setEligibility(Long adminId,Long id,EligibilityRequest request){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=lock(id);requireDraft(e);
        Set<Long> desired=new LinkedHashSet<>(request.voterIds());
        if(desired.size()!=request.voterIds().size())throw bad("DUPLICATE_VOTERS","Voter IDs must be unique.");
        Map<Long,UserAccount> available=new HashMap<>();
        users.findAllById(desired).forEach(u->available.put(u.getId(),u));
        if(available.size()!=desired.size()||available.values().stream().anyMatch(u->u.getRole()!=Role.VOTER||u.getApprovalStatus()!=ApprovalStatus.APPROVED))
            throw bad("INVALID_VOTERS","Only existing approved voters may be eligible.");
        List<ElectionEligibility> current=eligibility.findByElection_Id(id);
        Set<Long> existing=new HashSet<>();
        for(ElectionEligibility row:current){
            Long voterId=row.getVoter().getId();
            if(!desired.contains(voterId))eligibility.delete(row);else existing.add(voterId);
        }
        eligibility.flush();
        for(Long voterId:desired)if(!existing.contains(voterId)){
            ElectionEligibility row=new ElectionEligibility();row.setElection(e);row.setVoter(available.get(voterId));eligibility.save(row);
        }
        eligibility.flush();
        audit.record(admin,"ELIGIBILITY_UPDATED","ELECTION",id,"Draft election eligibility updated.");
        return eligibilityResponse(id);
    }

    private void requireEligible(Long voterId,Election e){
        if(e.getState()==ElectionState.DRAFT||!eligibility.existsByElection_IdAndVoter_Id(e.getId(),voterId))
            throw missing("Election"); // hide non-eligible or draft election details
    }
    private VoterElectionItem item(Long voterId,Election e,LocalDateTime time){
        return new VoterElectionItem(ElectionSummary.from(e,time),participation.existsByElection_IdAndVoter_Id(e.getId(),voterId));
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public List<VoterElectionItem> voterElections(Long voterId){
        actors.require(voterId,Role.VOTER);LocalDateTime time=now();
        return eligibility.findByVoter_Id(voterId).stream().map(ElectionEligibility::getElection)
                .filter(e->e.getState()!=ElectionState.DRAFT)
                .sorted(Comparator.comparing(Election::getStartAt).thenComparing(Election::getId))
                .map(e->item(voterId,e,time)).toList();
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public VoterElectionDetails voterElection(Long voterId,Long id){
        actors.require(voterId,Role.VOTER);Election e=get(id);requireEligible(voterId,e);
        return new VoterElectionDetails(summary(e),participation.existsByElection_IdAndVoter_Id(id,voterId),candidateSummaries(id));
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public List<ParticipationItem> history(Long voterId){
        actors.require(voterId,Role.VOTER);
        return participation.findByVoter_IdOrderByVotedAtDesc(voterId).stream().map(row->
                new ParticipationItem(row.getElection().getId(),row.getElection().getTitle(),row.getVotedAt().toInstant(ZoneOffset.UTC))).toList();
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public VoterDashboard voterDashboard(Long voterId){
        UserAccount user=actors.require(voterId,Role.VOTER);
        List<VoterElectionItem> items=voterElections(voterId);
        return new VoterDashboard(UserSummary.from(user,credentials.findById(voterId).map(AuthCredential::isTotpEnabled).orElse(false)),
                filter(items,ElectionStatus.ACTIVE),filter(items,ElectionStatus.UPCOMING),
                items.stream().filter(i->i.election().status()==ElectionStatus.COMPLETED||i.election().status()==ElectionStatus.RESULTS_PUBLISHED).toList(),
                filter(items,ElectionStatus.RESULTS_PUBLISHED),history(voterId));
    }
    private List<VoterElectionItem> filter(List<VoterElectionItem> items,ElectionStatus status){
        return items.stream().filter(i->i.election().status()==status).toList();
    }

    // One atomic transaction; serializes votes and election close on the same row.
    public VoteReceipt vote(Long voterId,Long id,CastVoteRequest request){
        Election e=lock(id);UserAccount voter=actors.require(voterId,Role.VOTER);requireEligible(voterId,e);
        if(e.statusAt(now())!=ElectionStatus.ACTIVE)throw conflict("ELECTION_NOT_ACTIVE","This election is not accepting votes.");
        if(participation.existsByElection_IdAndVoter_Id(id,voterId))throw conflict("ALREADY_VOTED","You have already voted in this election.");
        Candidate choice=candidates.findByIdAndElection_Id(request.candidateId(),id)
                .orElseThrow(()->bad("INVALID_CANDIDATE","Selected candidate does not belong to this election."));
        LocalDateTime castTime=now();
        if(e.statusAt(castTime)!=ElectionStatus.ACTIVE)throw conflict("ELECTION_NOT_ACTIVE","This election is not accepting votes.");
        VoterParticipation proof=new VoterParticipation();
        proof.setElection(e);proof.setVoter(voter);proof.setVotedAt(castTime);
        participation.saveAndFlush(proof); // unique election/voter constraint
        Ballot ballot=new Ballot();ballot.setElection(e);ballot.setCandidate(choice);
        ballots.saveAndFlush(ballot); // no voter ID, time or participation ID
        // Deliberately no audit event containing the ballot ID or selection.
        return new VoteReceipt(id,true,proof.getVotedAt().toInstant(ZoneOffset.UTC));
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public ElectionStatistics statistics(Long adminId,Long id){
        actors.require(adminId,Role.ADMIN);return stats(get(id));
    }
    private ElectionStatistics stats(Election e){
        long eligible=eligibility.countByElection_Id(e.getId());
        long voted=participation.countByElection_Id(e.getId());
        return new ElectionStatistics(summary(e),eligible,voted,ResultMath.percentage(voted,eligible),candidates.countByElection_Id(e.getId()));
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public List<ElectionStatistics> allStatistics(Long adminId){
        actors.require(adminId,Role.ADMIN);
        return elections.findAll(Sort.by(Sort.Direction.DESC,"id")).stream().map(this::stats).toList();
    }
    private void requireCompleted(Election e){
        ElectionStatus state=e.statusAt(now());
        if(state!=ElectionStatus.COMPLETED&&state!=ElectionStatus.RESULTS_PUBLISHED)
            throw conflict("RESULTS_UNAVAILABLE","Results are unavailable until voting has completed.");
    }
    private ElectionResults results(Election e){
        long eligible=eligibility.countByElection_Id(e.getId());
        long total=ballots.countByElection_Id(e.getId());
        long voted=participation.countByElection_Id(e.getId());
        List<CandidateResult> rows=candidates.findByElection_IdOrderByIdAsc(e.getId()).stream().map(c->{
            long n=ballots.countByElection_IdAndCandidate_Id(e.getId(),c.getId());
            return new CandidateResult(c.getId(),c.getFullName(),c.getDesignation(),CandidateSummary.from(c).photoPath(),n,ResultMath.percentage(n,total));
        }).toList();
        if(total!=voted||total>eligible||rows.stream().mapToLong(CandidateResult::votes).sum()!=total)
            throw conflict("RESULTS_INCONSISTENT","Ballot totals are inconsistent with participation. Review the database before publishing.");
        List<Long> leaders=ResultMath.leaders(rows);
        return new ElectionResults(summary(e),eligible,total,ResultMath.percentage(total,eligible),rows,ResultMath.outcome(leaders),leaders);
    }
    public ElectionResults adminResults(Long adminId,Long id){
        actors.require(adminId,Role.ADMIN);Election e=lock(id);requireCompleted(e);return results(e);
    }
    public ElectionResults publish(Long adminId,Long id){
        UserAccount admin=actors.require(adminId,Role.ADMIN);Election e=lock(id);requireCompleted(e);
        results(e); // verify final totals before changing publication state
        if(e.getState()!=ElectionState.RESULTS_PUBLISHED){
            if(e.getClosedAt()==null)e.setClosedAt(now());
            e.setState(ElectionState.RESULTS_PUBLISHED);e.setResultsPublishedAt(now());
            audit.record(admin,"RESULTS_PUBLISHED","ELECTION",id,"Final election results published.");
        }
        return results(e);
    }
    @Transactional(readOnly=true,isolation=Isolation.READ_COMMITTED)
    public ElectionResults voterResults(Long voterId,Long id){
        actors.require(voterId,Role.VOTER);Election e=get(id);requireEligible(voterId,e);
        if(e.getState()!=ElectionState.RESULTS_PUBLISHED)throw conflict("RESULTS_NOT_PUBLISHED","Results have not been published.");
        return results(e);
    }
}
