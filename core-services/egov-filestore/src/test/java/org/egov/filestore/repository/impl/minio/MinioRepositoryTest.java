package org.egov.filestore.repository.impl.minio;

import io.minio.MinioClient;
import org.egov.filestore.config.FileStoreConfig;
import org.egov.filestore.domain.model.FileLocation;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.File;
import java.io.UnsupportedEncodingException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.*;

class MinioRepositoryTest {

    @TempDir
    Path downloadFolder;

    @Test
    void testSaveFiles() {
        MinioRepository minioRepository = new MinioRepository();
        minioRepository.saveFiles(new ArrayList<>());
    }

    @Test
    void testSaveFilesDefaultArguments() throws UnsupportedEncodingException {
        MinioRepository minioRepository = new MinioRepository();
        FileLocation fileLocation = mock(FileLocation.class);
        when(fileLocation.getFileName()).thenReturn("foo.txt");
        MockMultipartFile multipartFile = new MockMultipartFile("Name", "AAAAAAAA".getBytes("UTF-8"));

        FileLocation fileLocation1 = new FileLocation("42", "Module", "Tag", "42", "foo.txt", "File Source");

        org.egov.filestore.domain.model.Artifact artifact = new org.egov.filestore.domain.model.Artifact(
                "Not all who wander are lost", multipartFile, fileLocation1, new HashMap<>(), "Jan 1, 2020 8:00am GMT+0100",
                "Jan 1, 2020 9:00am GMT+0100", 4L, 4L);
        artifact.setFileLocation(fileLocation);

        ArrayList<org.egov.filestore.domain.model.Artifact> artifactList = new ArrayList<>();
        artifactList.add(artifact);
        assertThrows(RuntimeException.class, () -> minioRepository.saveFiles(artifactList));
        verify(fileLocation).getFileName();
    }

    @Test
    void testGetFiles() {
        MinioRepository minioRepository = new MinioRepository();
        assertTrue(minioRepository.getFiles(new ArrayList<>()).isEmpty());
    }


    @Test
    void testRead() {
        MinioRepository minioRepository = repositoryWithDownloadFolder(60L);
        FileLocation fileLocation = mock(FileLocation.class);
        when(fileLocation.getFileName()).thenThrow(new CustomException("Code", "An error occurred"));
        when(fileLocation.getFileSource()).thenThrow(new CustomException("Code", "An error occurred"));
        when(fileLocation.getFileStoreId()).thenReturn("42");
        assertThrows(CustomException.class, () -> minioRepository.read(fileLocation));
        verify(fileLocation).getFileSource();
        verify(fileLocation).getFileStoreId();
    }

    @Test
    void copyIsKeptInTheDownloadFolder() throws Exception {
        MinioRepository minioRepository = repositoryWithDownloadFolder(60L);
        MinioClient minioClient = mock(MinioClient.class);
        doAnswer(call -> Files.write(new File((String) call.getArgument(2)).toPath(), "bill".getBytes()))
                .when(minioClient).getObject("bucket", "dl/bill.pdf", downloadFolder.resolve("42").toString());
        ReflectionTestUtils.setField(minioRepository, "minioClient", minioClient);

        Resource resource = minioRepository.read(new FileLocation("42", "Module", "Tag", "dl", "bucket/dl/bill.pdf", "minio"));

        assertEquals(4, resource.contentLength());
        verify(minioClient, times(1)).getObject(anyString(), anyString(), anyString());
    }

    @Test
    void onlyOldCopiesAreDeleted() throws Exception {
        File oldCopy = Files.createFile(downloadFolder.resolve("old")).toFile();
        File newCopy = Files.createFile(downloadFolder.resolve("new")).toFile();
        assertTrue(oldCopy.setLastModified(System.currentTimeMillis() - TimeUnit.MINUTES.toMillis(61)));
        assertTrue(newCopy.setLastModified(System.currentTimeMillis() - TimeUnit.MINUTES.toMillis(59)));

        repositoryWithDownloadFolder(60L).deleteOldDownloads();

        assertFalse(oldCopy.exists());
        assertTrue(newCopy.exists());
    }

    @Test
    void nothingIsDeletedWithAKeepTimeOfZero() throws Exception {
        File oldCopy = Files.createFile(downloadFolder.resolve("old")).toFile();
        assertTrue(oldCopy.setLastModified(System.currentTimeMillis() - TimeUnit.DAYS.toMillis(400)));

        repositoryWithDownloadFolder(0L).deleteOldDownloads();

        assertTrue(oldCopy.exists());
    }

    @Test
    void sameFileIsFetchedByOneRequestAtATime() throws Exception {
        MinioRepository minioRepository = repositoryWithDownloadFolder(60L);
        MinioClient minioClient = mock(MinioClient.class);
        AtomicInteger running = new AtomicInteger();
        AtomicInteger mostAtOnce = new AtomicInteger();
        doAnswer(call -> {
            mostAtOnce.accumulateAndGet(running.incrementAndGet(), Math::max);
            Thread.sleep(20);
            running.decrementAndGet();
            return null;
        }).when(minioClient).getObject(anyString(), anyString(), anyString());
        ReflectionTestUtils.setField(minioRepository, "minioClient", minioClient);

        IntStream.range(0, 8).mapToObj(i -> CompletableFuture.runAsync(() -> minioRepository
                .read(new FileLocation("42", "Module", "Tag", "dl", "bucket/dl/bill.pdf", "minio"))))
                .collect(Collectors.toList()).forEach(CompletableFuture::join);

        assertEquals(1, mostAtOnce.get());
    }

    private MinioRepository repositoryWithDownloadFolder(long keepTimeInMins) {
        FileStoreConfig fileStoreConfig = new FileStoreConfig();
        ReflectionTestUtils.setField(fileStoreConfig, "downloadFolder", downloadFolder.toString());
        ReflectionTestUtils.setField(fileStoreConfig, "downloadKeepTimeInMins", keepTimeInMins);
        MinioConfig minioConfig = new MinioConfig();
        ReflectionTestUtils.setField(minioConfig, "bucketName", "bucket");
        ReflectionTestUtils.setField(minioConfig, "source", "minio");
        MinioRepository minioRepository = new MinioRepository();
        ReflectionTestUtils.setField(minioRepository, "fileStoreConfig", fileStoreConfig);
        ReflectionTestUtils.setField(minioRepository, "minioConfig", minioConfig);
        return minioRepository;
    }
}
