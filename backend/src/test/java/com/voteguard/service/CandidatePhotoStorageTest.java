package com.voteguard.service;
import com.voteguard.exception.ApiException;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Path;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import static org.junit.jupiter.api.Assertions.*;
class CandidatePhotoStorageTest {
    @TempDir Path path;
    @Test void acceptsRealPngAndRejectsFakeFiles()throws Exception{
        CandidatePhotoStorage storage=new CandidatePhotoStorage(path.toString());
        BufferedImage image=new BufferedImage(12,12,BufferedImage.TYPE_INT_RGB);
        var out=new ByteArrayOutputStream();ImageIO.write(image,"png",out);
        String key=storage.store(new MockMultipartFile("file","portrait.png","image/png",out.toByteArray()));
        assertTrue(key.endsWith(".png"));
        assertTrue(storage.read(key).length>0);
        assertThrows(ApiException.class,()->storage.read("../secret.txt"));
        assertThrows(ApiException.class,()->storage.store(new MockMultipartFile("file","fake.png","image/png","not a PNG".getBytes())));
        storage.removeAfterCommit(key);
        assertThrows(ApiException.class,()->storage.read(key));
    }
}
