package org.egov.filestore.utils;

import java.io.IOException;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.extern.slf4j.Slf4j;

@Component
@Slf4j
public class StorageUtil {

	private ObjectMapper objectMapper;

	@Autowired
	public StorageUtil(ObjectMapper objectMapper) {
		this.objectMapper = objectMapper;
	}

	public RequestInfo getRequestInfo(String requestInfoBase64) {
		RequestInfo requestInfo = null;
		try {
			//String decoded = new String(Base64.getDecoder().decode(requestInfoBase64));
			if(requestInfoBase64 != null)
			requestInfo = objectMapper.readValue(requestInfoBase64, RequestInfo.class);
			else
				return new RequestInfo();
		} catch (IOException e) {

			log.error(e.getMessage());
			throw new CustomException("INVALID_REQ_INFO","Failed to deserialization the requestinfo object");
		}
		return (null != requestInfo) ? requestInfo : new RequestInfo();
	}

	/**
	 * Reads the user that the gateway confirmed. A file is never refused because of this header.
	 * 
	 * @param userInfo
	 * @return
	 */
	public User getUser(String userInfo) {
		if (userInfo == null)
			return null;
		try {
			return objectMapper.readValue(userInfo, User.class);
		} catch (IOException e) {
			log.error("The user of the upload could not be read, the file is saved without it");
			return null;
		}
	}


}
