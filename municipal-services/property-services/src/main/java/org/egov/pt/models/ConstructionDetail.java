package org.egov.pt.models;

import java.math.BigDecimal;

import org.egov.pt.util.PlainDecimalDeserializer;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;

import jakarta.validation.constraints.Digits;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

/**
 * Construction/constructionDetail details are captured here. Detail information
 * of the constructionDetail including floor wise usage and area are saved as
 * seperate units .For each financial year construction details may change.
 * constructionDetail object is required for tax calculation
 */

@ToString
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConstructionDetail {

	// More decimals are accepted; the table keeps two
	@Digits(integer = 8, fraction = 20)
	@JsonProperty("carpetArea")
	@JsonDeserialize(using = PlainDecimalDeserializer.class)
	private BigDecimal carpetArea;

	@Digits(integer = 8, fraction = 20)
	@JsonProperty("builtUpArea")
	@JsonDeserialize(using = PlainDecimalDeserializer.class)
	private BigDecimal builtUpArea;

	@Digits(integer = 8, fraction = 20)
	@JsonProperty("plinthArea")
	@JsonDeserialize(using = PlainDecimalDeserializer.class)
	private BigDecimal plinthArea;

	@Digits(integer = 8, fraction = 20)
	@JsonProperty("superBuiltUpArea")
	@JsonDeserialize(using = PlainDecimalDeserializer.class)
	private BigDecimal superBuiltUpArea;

	@JsonProperty("constructionType")
	private String constructionType;

	@JsonProperty("constructionDate")
	private Long constructionDate;

	@JsonProperty("dimensions")
	private Object dimensions;

}
