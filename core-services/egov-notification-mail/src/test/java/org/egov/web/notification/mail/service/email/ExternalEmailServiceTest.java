package org.egov.web.notification.mail.service.email;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.egov.web.notification.mail.config.EmailProperties;
import org.egov.web.notification.mail.consumer.contract.Email;
import org.egov.web.notification.mail.service.ExternalEmailService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import java.util.Collections;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

public class ExternalEmailServiceTest {

    private final JavaMailSenderImpl mailSender = mock(JavaMailSenderImpl.class);
    private final EmailProperties properties = mock(EmailProperties.class);
    private final ExternalEmailService service = new ExternalEmailService(mailSender, properties);

    private Email email(boolean html) {
        return Email.builder().emailTo(Collections.singleton("to@example.com")).subject("Subject").body("Body").isHTML(html).build();
    }

    @Test
    public void htmlMailWithoutAttachmentIsSent() throws Exception {
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(message);
        when(properties.getMailSenderFrom()).thenReturn("djb@example.com");

        service.sendEmail(email(true));

        verify(mailSender).send(message);
        assertEquals("djb@example.com", message.getFrom()[0].toString());
    }

    @Test
    public void userNameThatIsNoMailAddressIsNotUsedAsSender() {
        when(properties.getMailSenderFrom()).thenReturn("test");
        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);

        service.sendEmail(email(false));

        verify(mailSender).send(sent.capture());
        assertNull(sent.getValue().getFrom());
        assertEquals("Body", sent.getValue().getText());
    }
}
