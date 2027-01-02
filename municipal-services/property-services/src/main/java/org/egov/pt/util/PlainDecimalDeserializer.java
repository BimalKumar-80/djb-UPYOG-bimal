package org.egov.pt.util;

import java.io.IOException;
import java.math.BigDecimal;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.deser.std.NumberDeserializers.BigDecimalDeserializer;

/**
 * Reads 110.0, 110.00 and 1.1E+2 as 110, so the same area always looks the same
 * when an update is compared with the saved property.
 */
public class PlainDecimalDeserializer extends BigDecimalDeserializer {

	private static final long serialVersionUID = 1L;

	@Override
	public BigDecimal deserialize(JsonParser parser, DeserializationContext context) throws IOException {
		BigDecimal value = super.deserialize(parser, context);
		if (value == null)
			return null;

		BigDecimal plain = value.stripTrailingZeros();
		return plain.scale() < 0 ? plain.setScale(0) : plain;
	}
}
