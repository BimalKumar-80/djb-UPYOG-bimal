package org.egov.inbox.module;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/** Puts requests and answers in one fixed form, so that two runs can be compared as text */
class Answers {

	private static final long SIXTY_DAYS = 60 * 86400000L;

	private Answers() {
	}

	/** Keys sorted, lists of plain values sorted, today's times replaced, login details shortened to the user */
	static String normalise(Object value) {
		return String.valueOf(plain(value));
	}

	private static Object plain(Object value) {
		if (value instanceof Map) {
			Map<String, Object> sorted = new TreeMap<>();
			((Map<?, ?>) value).forEach((key, v) -> sorted.put(String.valueOf(key),
					"RequestInfo".equals(key) ? caller(v) : plain(v)));
			return sorted;
		}
		if (value instanceof List) {
			List<Object> list = new ArrayList<>();
			((List<?>) value).forEach(v -> list.add(plain(v)));
			boolean simple = list.stream().noneMatch(v -> v instanceof Map || v instanceof List);
			return simple ? list.stream().map(String::valueOf).sorted().collect(Collectors.toList()) : list;
		}
		String text = String.valueOf(value);
		if (text.matches("\\d{13}") && Math.abs(Long.parseLong(text) - System.currentTimeMillis()) < SIXTY_DAYS)
			return "<time>";
		return text;
	}

	private static String caller(Object requestInfo) {
		Object user = requestInfo instanceof Map ? ((Map<?, ?>) requestInfo).get("userInfo") : null;
		return user instanceof Map ? "<" + ((Map<?, ?>) user).get("uuid") + ">" : "<none>";
	}
}
