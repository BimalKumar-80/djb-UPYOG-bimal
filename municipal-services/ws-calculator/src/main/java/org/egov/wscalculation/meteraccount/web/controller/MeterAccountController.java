package org.egov.wscalculation.meteraccount.web.controller;

import java.util.Collections;

import jakarta.validation.Valid;

import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.service.MeterAccountSearchResult;
import org.egov.wscalculation.meteraccount.service.MeterAccountBulkRegistrationSummary;
import org.egov.wscalculation.meteraccount.service.MeterAccountRegistrationResult;
import org.egov.wscalculation.meteraccount.service.MeterAccountService;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountRequest;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountBulkRequest;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountBulkRegistrationItem;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountBulkResponse;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountResponse;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountSearchRequest;
import org.egov.wscalculation.util.ResponseInfoFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/meterAccount")
public class MeterAccountController {

    private final MeterAccountService meterAccountService;
    private final ResponseInfoFactory responseInfoFactory;

    public MeterAccountController(MeterAccountService meterAccountService, ResponseInfoFactory responseInfoFactory) {
        this.meterAccountService = meterAccountService;
        this.responseInfoFactory = responseInfoFactory;
    }

    @PostMapping(value = "/_create", produces = "application/json")
    public ResponseEntity<MeterAccountResponse> create(@Valid @RequestBody MeterAccountRequest request) {
        MeterAccount created = meterAccountService.create(request.getMeterAccount(), request.getRequestInfo());
        MeterAccountResponse response = MeterAccountResponse.builder()
                .responseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true))
                .meterAccounts(Collections.singletonList(created))
                .totalCount(1L)
                .offset(0)
                .limit(1)
                .build();
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    /** Idempotent endpoint for new-connection activation events and safe re-delivery. */
    @PostMapping(value = "/_register", produces = "application/json")
    public ResponseEntity<MeterAccountResponse> register(@Valid @RequestBody MeterAccountRequest request) {
        MeterAccount registered = meterAccountService.register(request.getMeterAccount(), request.getRequestInfo());
        MeterAccountResponse response = MeterAccountResponse.builder()
                .responseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true))
                .meterAccounts(Collections.singletonList(registered))
                .totalCount(1L)
                .offset(0)
                .limit(1)
                .build();
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    /** Batch registration for migration scripts. Maximum 200 accounts per request. */
    @PostMapping(value = "/_bulkRegister", produces = "application/json")
    public ResponseEntity<MeterAccountBulkResponse> bulkRegister(@Valid @RequestBody MeterAccountBulkRequest request) {
        MeterAccountBulkRegistrationSummary summary = meterAccountService.bulkRegister(
                request.getMeterAccounts(), request.getRequestInfo());
        java.util.List<MeterAccountBulkRegistrationItem> items = new java.util.ArrayList<>();
        for (MeterAccountRegistrationResult result : summary.getResults()) {
            items.add(new MeterAccountBulkRegistrationItem(result.getStatus(), result.getMeterAccount()));
        }
        MeterAccountBulkResponse response = new MeterAccountBulkResponse(
                responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true),
                items, items.size(), summary.getCreatedCount(), summary.getExistingCount());
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @PostMapping(value = "/_update", produces = "application/json")
    public ResponseEntity<MeterAccountResponse> update(@Valid @RequestBody MeterAccountRequest request) {
        MeterAccount updated = meterAccountService.update(request.getMeterAccount(), request.getRequestInfo());
        MeterAccountResponse response = MeterAccountResponse.builder()
                .responseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true))
                .meterAccounts(Collections.singletonList(updated))
                .totalCount(1L)
                .offset(0)
                .limit(1)
                .build();
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @PostMapping(value = "/_search", produces = "application/json")
    public ResponseEntity<MeterAccountResponse> search(@Valid @RequestBody MeterAccountSearchRequest request) {
        MeterAccountSearchResult result = meterAccountService.search(request);
        MeterAccountResponse response = MeterAccountResponse.builder()
                .responseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true))
                .meterAccounts(result.getMeterAccounts())
                .totalCount(result.getTotalCount())
                .offset(result.getOffset())
                .limit(result.getLimit())
                .build();
        return new ResponseEntity<>(response, HttpStatus.OK);
    }
}
