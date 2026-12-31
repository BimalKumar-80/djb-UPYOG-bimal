package org.egov.web.contract;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import jakarta.validation.constraints.NotEmpty;
import org.egov.web.validator.SafeHtml;

@Builder
@Getter
@AllArgsConstructor
@NoArgsConstructor
public class UpdateMessage {
	@NotEmpty
    @SafeHtml
	private String code;
	@NotEmpty
    @SafeHtml
	private String message;
}
