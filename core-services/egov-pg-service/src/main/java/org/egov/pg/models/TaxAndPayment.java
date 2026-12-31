package org.egov.pg.models;

import lombok.*;
import org.egov.pg.validator.SafeHtml;

import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

@Getter
@Setter
@ToString
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class TaxAndPayment {

	private BigDecimal taxAmount;

	@NotNull
	private BigDecimal amountPaid;

	@SafeHtml
	@NotNull
	private String billId;
}