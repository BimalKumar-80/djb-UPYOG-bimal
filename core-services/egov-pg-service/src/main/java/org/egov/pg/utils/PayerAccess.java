package org.egov.pg.utils;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.pg.models.Transaction;

/** A citizen may see a payment they started or are the payer for. Other users are not limited here. */
public class PayerAccess {

    private PayerAccess() {
    }

    /** The citizen the answer must be limited to, or null when there is no such limit. */
    public static String limitedTo(RequestInfo requestInfo) {
        User user = requestInfo == null ? null : requestInfo.getUserInfo();
        if (user == null || !"CITIZEN".equalsIgnoreCase(user.getType()))
            return null;
        return user.getUuid() == null ? "" : user.getUuid();
    }

    public static boolean canSee(RequestInfo requestInfo, Transaction transaction) {
        String citizen = limitedTo(requestInfo);
        return citizen == null
                || (transaction.getUser() != null && citizen.equals(transaction.getUser().getUuid()))
                || (transaction.getAuditDetails() != null && citizen.equals(transaction.getAuditDetails().getCreatedBy()));
    }
}
