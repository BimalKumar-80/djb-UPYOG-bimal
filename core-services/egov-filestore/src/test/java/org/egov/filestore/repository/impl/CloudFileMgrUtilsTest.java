package org.egov.filestore.repository.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.ByteArrayInputStream;

import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

class CloudFileMgrUtilsTest {

	@Test
	void damagedPictureGivesAClearError() {
		ByteArrayInputStream damagedPicture = new ByteArrayInputStream("not a picture".getBytes());

		CustomException error = assertThrows(CustomException.class,
				() -> new CloudFileMgrUtils().createVersionsOfImage(damagedPicture, "photo.png"));

		assertEquals("EG_FILESTORE_INVALID_INPUT", error.getCode());
	}
}
