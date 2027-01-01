package org.egov.waterconnection.web.controller;

import jakarta.validation.Valid;

import org.egov.waterconnection.service.RmsKnoValidationService;
import org.egov.waterconnection.util.ResponseInfoFactory;
import org.egov.waterconnection.web.models.rms.RmsKnoValidationRequest;
import org.egov.waterconnection.web.models.rms.RmsKnoValidationResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controller exposing wrapper endpoint for DJB old RMS (Wipro) KNO validation.
 */
@RestController
@RequestMapping("/wc/rms/kno")
public class RmsMutationController {

    @Autowired
    private RmsKnoValidationService rmsKnoValidationService;

    @Autowired
    private ResponseInfoFactory responseInfoFactory;

    @RequestMapping(value = "/_validate", method = RequestMethod.POST, produces = "application/json")
    public ResponseEntity<RmsKnoValidationResponse> validateKno(
            @Valid @RequestBody RmsKnoValidationRequest request) {
        RmsKnoValidationResponse response = rmsKnoValidationService.validateKno(request);
        response.setResponseInfo(
                responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true));
        return new ResponseEntity<>(response, HttpStatus.OK);
    }
}
