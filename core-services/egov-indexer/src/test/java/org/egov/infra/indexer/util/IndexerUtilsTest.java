package org.egov.infra.indexer.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.egov.infra.indexer.web.contract.Index;
import org.junit.jupiter.api.Test;

class IndexerUtilsTest {

	private final IndexerUtils indexerUtils = new IndexerUtils();

	private String idOf(String idPaths, String json) {
		return indexerUtils.buildIndexId(Index.builder().id(idPaths).build(), json);
	}

	@Test
	void idPathsMayHaveASpaceAfterTheComma() {
		String json = "{\"id\":\"A1\",\"tenantId\":\"dl.djb\"}";

		assertEquals("A1dl.djb", idOf("$.id,$.tenantId", json));
		assertEquals("A1dl.djb", idOf("$.id, $.tenantId", json));
	}

	@Test
	void emptyPartOfTheIdIsLeftOut() {
		assertEquals("A1", idOf("$.id, $.tenantId", "{\"id\":\"A1\",\"tenantId\":null}"));
	}

	@Test
	void recordWithoutIdHasNoIndexId() {
		assertNull(idOf("$.id, $.tenantId", "{\"tenantId\":\"dl.djb\"}"));
	}
}
