package com.voteguard.controller;
import com.voteguard.service.ElectionService;
import org.springframework.http.*;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/candidates")
public class CandidatePhotoController {
    private final ElectionService elections;
    public CandidatePhotoController(ElectionService elections){this.elections=elections;}
    @GetMapping(value="/{id}/photo",produces=MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> photo(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).cacheControl(CacheControl.noStore())
                .body(elections.photo(Long.valueOf(jwt.getSubject()),id));
    }
}
