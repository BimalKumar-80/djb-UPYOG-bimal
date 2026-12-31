package org.egov.pg.web.models;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.*;
import org.egov.pg.models.Transaction;

@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
@Builder
@ToString
public class TransactionCriteria {

    private String tenantId;

    private String txnId;

    private String billId;

    private String userUuid;

    private String receipt;

    private String consumerCode;

    @JsonIgnore
    private Long createdTime;

    private Transaction.TxnStatusEnum txnStatus;

    /** Set by the service, never by the caller: only payments started by or for this user. */
    @JsonIgnore
    private String visibleTo;

    @JsonIgnore
    private int limit;

    @JsonIgnore
    private int offset;

}
