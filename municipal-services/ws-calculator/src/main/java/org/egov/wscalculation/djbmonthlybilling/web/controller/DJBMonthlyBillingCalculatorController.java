package org.egov.wscalculation.djbmonthlybilling.web.controller;

import jakarta.validation.Valid;

import org.egov.wscalculation.djbmonthlybilling.service.DJBMonthlyBillingCalculatorService;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorRequest;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorResponse;
import org.egov.wscalculation.util.ResponseInfoFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/monthly-billing")
public class DJBMonthlyBillingCalculatorController {

    private final DJBMonthlyBillingCalculatorService calculatorService;
    private final ResponseInfoFactory responseInfoFactory;

    public DJBMonthlyBillingCalculatorController(DJBMonthlyBillingCalculatorService calculatorService,
            ResponseInfoFactory responseInfoFactory) {
        this.calculatorService = calculatorService;
        this.responseInfoFactory = responseInfoFactory;
    }

    /**
     * Read-only simulation endpoint for manually entered previous/current readings.
     * It fetches MDMS masters and calculates charges; it does not create any billing records.
     */
    @PostMapping("/_calculate")
    public ResponseEntity<DJBMonthlyBillingCalculatorResponse> calculate(
            @Valid @RequestBody DJBMonthlyBillingCalculatorRequest request) {

        // Calculate first so validation errors are raised by the service with a
        // meaningful message before response metadata is constructed.
        DJBMonthlyBillingCalculatorResponse.CalculationDetails calculation = calculatorService.calculate(request);
        DJBMonthlyBillingCalculatorResponse response = DJBMonthlyBillingCalculatorResponse.builder()
                .responseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true))
                .calculation(calculation)
                .build();
        return new ResponseEntity<DJBMonthlyBillingCalculatorResponse>(response, HttpStatus.OK);
    }
}
