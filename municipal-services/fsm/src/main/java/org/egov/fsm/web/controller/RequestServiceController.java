package org.egov.fsm.web.controller;


import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.fsm.models.CriteriyaSearch;
import org.egov.fsm.models.CriteriyaSearchDto;
import org.egov.fsm.models.RequestDetailsByDriverId;
import org.egov.fsm.service.FSMService;
import org.egov.fsm.util.ResponseInfoFactory;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import javax.annotation.processing.Generated;
import javax.validation.Valid;
import java.util.List;

@Generated(value = "org.egov.codegen.SpringBootCodegen", date = "2025-01-16T15:46:56.897+05:30")

@Controller
@Slf4j
public class RequestServiceController {

	@Autowired
	private FSMService fsmService;

	@Autowired
	private ResponseInfoFactory responseInfoFactory;


	private void requireAuthenticatedUser(RequestInfo requestInfo) {
		if (requestInfo == null || requestInfo.getUserInfo() == null
				|| requestInfo.getUserInfo().getUuid() == null
				|| requestInfo.getUserInfo().getUuid().isBlank()) {
			throw new CustomException("UNAUTHORIZED", "Authentication is required");
		}
	}

	@PostMapping("/rs/v1/_driver_assignments")
	public ResponseEntity<RequestDetailsByDriverId> getDriverAssignments(
			@RequestBody @Valid CriteriyaSearchDto searchDto) {

		CriteriyaSearch criteria = searchDto.getCriteriyaSearch();

		List<RequestDetailsByDriverId.RequestDetailsInfo> details = fsmService.fsmSearchByDriver(criteria);

		RequestDetailsByDriverId response = RequestDetailsByDriverId.builder()
				.requestDetailsInfo(details)
				.responseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(searchDto.getRequestInfo(), true))
				.build();

		return new ResponseEntity<>(response, HttpStatus.OK);
	}
}
