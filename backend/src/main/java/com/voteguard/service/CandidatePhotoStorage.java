package com.voteguard.service;
import com.voteguard.exception.ApiException;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

@Service
public class CandidatePhotoStorage {
    private final Path root;
    public CandidatePhotoStorage(@Value("${voteguard.storage.candidate-dir}") String dir) {
        root=Path.of(dir).toAbsolutePath().normalize();
    }
    public String store(MultipartFile file){
        if(file==null || file.isEmpty() || file.getSize()>2*1024*1024
                || !Set.of("image/jpeg","image/png").contains(Objects.toString(file.getContentType(),"")))
            throw invalid();
        BufferedImage image;
        try(InputStream raw=file.getInputStream(); ImageInputStream in=ImageIO.createImageInputStream(raw)){
            if(in==null)throw invalid();
            Iterator<ImageReader> readers=ImageIO.getImageReaders(in);
            if(!readers.hasNext())throw invalid();
            ImageReader reader=readers.next();
            try{
                reader.setInput(in,true,true);
                if(!Set.of("JPEG","PNG").contains(reader.getFormatName().toUpperCase(Locale.ROOT)))throw invalid();
                int w=reader.getWidth(0), h=reader.getHeight(0);
                if(w<1||h<1||w>2000||h>2000)throw invalid();
                image=reader.read(0);
            }finally{reader.dispose();}
        }catch(IOException | IllegalArgumentException ex){throw invalid();}
        double factor=Math.min(1.0,800.0/Math.max(image.getWidth(),image.getHeight()));
        BufferedImage clean=new BufferedImage(Math.max(1,(int)Math.round(image.getWidth()*factor)),
                Math.max(1,(int)Math.round(image.getHeight()*factor)),BufferedImage.TYPE_INT_RGB);
        Graphics2D g=clean.createGraphics();
        try{
            g.setColor(Color.WHITE);g.fillRect(0,0,clean.getWidth(),clean.getHeight());
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION,RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(image,0,0,clean.getWidth(),clean.getHeight(),null);
        }finally{g.dispose();}
        String key=UUID.randomUUID()+".png";
        try{
            Files.createDirectories(root);
            var out=new ByteArrayOutputStream();
            if(!ImageIO.write(clean,"png",out))throw new IOException("PNG encoder unavailable");
            Files.write(safePath(key),out.toByteArray(),StandardOpenOption.CREATE_NEW);
        }catch(IOException ex){throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,"PHOTO_STORAGE_ERROR","Photo could not be saved.");}
        if(TransactionSynchronizationManager.isSynchronizationActive()){
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
                @Override public void afterCompletion(int status){if(status!=STATUS_COMMITTED)deleteQuietly(key);}
            });
        }
        return key;
    }
    public byte[] read(String key){
        if(key==null)throw notFound();
        Path path=safePath(key);
        try{
            if(!Files.isRegularFile(path,LinkOption.NOFOLLOW_LINKS)||Files.size(path)>5*1024*1024)throw notFound();
            return Files.readAllBytes(path);
        }catch(IOException ex){throw notFound();}
    }
    public void removeAfterCommit(String key){
        if(key==null)return;
        if(TransactionSynchronizationManager.isSynchronizationActive())
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
                @Override public void afterCommit(){deleteQuietly(key);}
            });
        else deleteQuietly(key);
    }
    private Path safePath(String key){
        if(!key.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.png"))throw notFound();
        return root.resolve(key).normalize();
    }
    private void deleteQuietly(String key){try{Files.deleteIfExists(safePath(key));}catch(Exception ignored){}}
    private ApiException invalid(){return new ApiException(HttpStatus.BAD_REQUEST,"INVALID_PHOTO","Upload a JPEG or PNG up to 2 MB and 2000 × 2000 pixels.");}
    private ApiException notFound(){return new ApiException(HttpStatus.NOT_FOUND,"PHOTO_NOT_FOUND","Candidate photo not found.");}
}
