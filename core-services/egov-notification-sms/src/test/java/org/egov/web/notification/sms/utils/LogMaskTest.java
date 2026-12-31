package org.egov.web.notification.sms.utils;

import org.egov.web.notification.sms.consumer.contract.SMSRequest;
import org.egov.web.notification.sms.consumer.contract.WhatsAppRequest;
import org.egov.web.notification.sms.models.Sms;
import org.junit.jupiter.api.Test;

import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;

public class LogMaskTest {

    private static final String MOBILE = "9876543210";
    private static final String CODE = "482913";

    @Test
    public void onlyTheLastFourDigitsAreShown() {
        assertEquals("****3210", LogMask.mask(MOBILE));
        assertEquals("****", LogMask.mask("321"));
        assertEquals("****", LogMask.mask(null));
    }

    @Test
    public void numbersInTheAnswerOfTheProviderAreHiddenButItsMessageIdStays() {
        assertEquals("{\"dest\":[\"****3210\"],\"wa_id\":\"****3210\",\"id\":\"1777179257652604066\"}",
                LogMask.maskNumbers("{\"dest\":[\"9876543210\"],\"wa_id\":\"919876543210\",\"id\":\"1777179257652604066\"}"));
        assertNull(LogMask.maskNumbers(null));
    }

    @Test
    public void messagesDoNotShowTheCodeOrTheNumber() {
        Sms sms = Sms.builder().mobileNumber(MOBILE).message("Your OTP is " + CODE).users(new String[]{"eKycOtpSend", CODE})
                .parameters(Arrays.asList(CODE)).templateId("1777179257652604066").build();
        SMSRequest request = new SMSRequest();
        request.setMobileNumber(MOBILE);
        request.setMessage("Your OTP is " + CODE);
        request.setParameters(Arrays.asList(CODE));
        WhatsAppRequest whatsApp = WhatsAppRequest.builder().mobileNumber(MOBILE).parameters(Arrays.asList(CODE)).build();

        for (Object message : Arrays.asList(sms, request, whatsApp)) {
            assertFalse(message.toString().contains(CODE));
            assertFalse(message.toString().contains(MOBILE));
        }
    }

    @Test
    public void anOtpIsNotKeptOnTheErrorTopicButOtherMessagesAre() {
        SMSRequest otp = new SMSRequest();
        otp.setMobileNumber(MOBILE);
        otp.setMessage("Your OTP is " + CODE);
        otp.setUsers(new String[]{"eKycOtpSend", CODE});
        assertNull(otp.withoutOtp().getMessage());
        assertEquals(1, otp.getUsers().length);
        assertEquals(MOBILE, otp.getMobileNumber());

        WhatsAppRequest whatsApp = WhatsAppRequest.builder().templateName("djb_portal_otp_verification")
                .parameters(Arrays.asList(CODE)).build();
        assertNull(whatsApp.withoutOtp().getParameters());

        SMSRequest bill = new SMSRequest();
        bill.setMessage("Your bill is due");
        assertEquals("Your bill is due", bill.withoutOtp().getMessage());
    }
}
