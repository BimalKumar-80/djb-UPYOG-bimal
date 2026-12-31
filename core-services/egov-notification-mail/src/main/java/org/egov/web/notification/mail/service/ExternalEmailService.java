package org.egov.web.notification.mail.service;

import org.egov.web.notification.mail.config.EmailProperties;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

import org.egov.web.notification.mail.consumer.contract.Attachments;
import org.egov.web.notification.mail.consumer.contract.Email;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import lombok.extern.slf4j.Slf4j;

@Service
@ConditionalOnProperty(value = "mail.enabled", havingValue = "true")
@Slf4j
public class ExternalEmailService implements EmailService {

	public static final String EXCEPTION_MESSAGE = "Exception creating HTML email";
	private JavaMailSenderImpl mailSender;
	private EmailProperties emailProperties;

    public ExternalEmailService(JavaMailSenderImpl mailSender, EmailProperties emailProperties) {
        this.mailSender = mailSender;
        this.emailProperties = emailProperties;
    }
    
    @Override
    public void sendEmail(Email email) {
		if(email.isHTML()) {
			sendHTMLEmail(email);
		} else {
			sendTextEmail(email);
		}
    }

	private void sendTextEmail(Email email) {
		final SimpleMailMessage mailMessage = new SimpleMailMessage();
		if (hasSenderAddress()) {
			mailMessage.setFrom(emailProperties.getMailSenderFrom());
		}
		mailMessage.setTo(email.getEmailTo().toArray(new String[0]));
		mailMessage.setSubject(email.getSubject());
		mailMessage.setText(email.getBody());
		mailSender.send(mailMessage);
	}

	private void sendHTMLEmail(Email email) {
		MimeMessage message = mailSender.createMimeMessage();
		MimeMessageHelper helper;
		Attachments attachment = email.getAttachments();
		try {
			helper = new MimeMessageHelper(message, true);
			if (hasSenderAddress()) {
				helper.setFrom(emailProperties.getMailSenderFrom());
			}
			helper.setTo(email.getEmailTo().toArray(new String[0]));
			helper.setSubject(email.getSubject());
			helper.setText(email.getBody(), true);
			// Most HTML mails come without a file
			if (attachment != null && attachment.getContent() != null) {
				helper.addAttachment(attachment.getFileName(), new ByteArrayResource(attachment.getContent()), attachment.getContentType());
			}
	        //log.info("Printing Records for Email");
	        //log.info("Recors is ================================"+message);
		} catch (MessagingException e) {
			log.error(EXCEPTION_MESSAGE, e);
			throw new RuntimeException(e);
		}
		mailSender.send(message);
	}

	/** The user name of the mail account is not always a mail address. */
	private boolean hasSenderAddress() {
		return emailProperties.getMailSenderFrom() != null && emailProperties.getMailSenderFrom().contains("@");
	}
}
