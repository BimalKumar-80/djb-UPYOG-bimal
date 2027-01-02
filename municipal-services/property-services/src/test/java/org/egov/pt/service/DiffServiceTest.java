package org.egov.pt.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.egov.pt.models.Property;
import org.egov.pt.util.PTConstants;
import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

class DiffServiceTest {

	private final DiffService diffService = new DiffService();

	private Property propertyWithArea(String area) throws JsonProcessingException {
		String json = "{'superBuiltUpArea':" + area + ",'units':[{'id':'unit-1','floorNo':0,'arv':" + area
				+ ",'constructionDetail':{'builtUpArea':" + area + "}}]}";
		return new ObjectMapper().readValue(json.replace('\'', '"'), Property.class);
	}

	@Test
	void sameAreaInAnotherFormIsNoChange() throws JsonProcessingException {
		for (String flow : List.of("", PTConstants.MUTATION_PROCESS_CONSTANT))
			for (String area : List.of("110", "110.0", "110.00")) {
				assertTrue(diffService.getObjectsAdded(propertyWithArea(area), propertyWithArea("1.1E+2"), flow).isEmpty());
				assertTrue(diffService.getUpdatedFields(propertyWithArea(area), propertyWithArea("1.1E+2"), flow).isEmpty());
			}
	}

	@Test
	void anotherAreaIsAChange() throws JsonProcessingException {
		assertEquals(List.of("ConstructionDetail", "Unit"),
				diffService.getObjectsAdded(propertyWithArea("111"), propertyWithArea("1.1E+2"), "").stream().sorted().toList());
	}
}
