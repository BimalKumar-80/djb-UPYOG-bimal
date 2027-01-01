package org.egov.userevent.utils;

import org.egov.userevent.model.RecepientEvent;
import org.egov.userevent.web.contract.Event;
import org.egov.userevent.web.contract.EventSearchCriteria;
import org.egov.userevent.web.contract.Recepient;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;

public class UserEventsUtilsTest {

    private final UserEventsUtils utils = new UserEventsUtils();

    @Test
    public void citizenFindsEventsForTheUserTheRoleAndTheTenant() {
        EventSearchCriteria criteria = new EventSearchCriteria();
        criteria.setUserids(Collections.singletonList("user-1"));
        criteria.setRoles(Collections.singletonList("CITIZEN.CITIZEN"));
        criteria.setTenantId("dl.djb");

        utils.buildRecepientListForSearch(criteria);

        assertEquals(Arrays.asList("user-1", "CITIZEN|*|*", "*|CITIZEN|*", "CITIZEN|CITIZEN|*", "CITIZEN|*|dl.djb",
                "*|CITIZEN|dl.djb", "CITIZEN|CITIZEN|dl.djb", "*|*|dl.djb", "All"), criteria.getRecepients());
    }

    @Test
    public void usersComeBeforeRoles() {
        assertEquals(Arrays.asList("user-1", "user-2"), recepients(new Recepient(
                new ArrayList<>(Collections.singletonList("CITIZEN.CITIZEN")), Arrays.asList("user-1", "user-2"))));
        assertEquals(Collections.singletonList("CITIZEN|CITIZEN|dl.djb"), recepients(new Recepient(
                new ArrayList<>(Collections.singletonList("CITIZEN.CITIZEN")), null)));
    }

    @Test
    public void withoutRecepientsTheEventIsForTheWholeTenant() {
        assertEquals(Collections.singletonList("*|*|dl.djb"), recepients(null));
        assertEquals(Collections.singletonList("*|*|dl.djb"), recepients(new Recepient()));
    }

    private List<String> recepients(Recepient recepient) {
        Event event = Event.builder().id("e1").tenantId("dl.djb").recepient(recepient).build();
        List<RecepientEvent> found = new ArrayList<>();
        utils.manageRecepients(event, found);
        return found.stream().map(RecepientEvent::getRecepient).collect(Collectors.toList());
    }
}
