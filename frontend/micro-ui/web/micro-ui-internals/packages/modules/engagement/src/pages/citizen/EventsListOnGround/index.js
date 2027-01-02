import { Card, CardCaption, Header, Loader, OnGroundEventCard } from "@djb25/digit-ui-react-components";
import React from "react";
import { useTranslation } from "react-i18next";

const EventsListOnGround = ({ variant, parentRoute }) => {
  const { t } = useTranslation();
  const navigate = Digit.Hooks.useCustomNavigate();

  const tenantId = Digit.ULBService.getCitizenCurrentTenant();
  const { data: { unreadCount: preVisitUnseenEventsCount } = {}, isSuccess: preVisitUnseenEventsCountLoaded } = Digit.Hooks.useNotificationCount({
    tenantId,
  });

  const { data: EventsData, isLoading: EventsDataLoading } = Digit.Hooks.useEvents({ tenantId, variant });

  if (EventsDataLoading || !preVisitUnseenEventsCountLoaded) return <Loader />;

  function onEventCardClick(id) {
    navigate(parentRoute + "/events/details/" + id);
  }

  return (
    <div className="CitizenEngagementNotificationWrapper">
      <Header>{`${t("EVENTS_EVENTS_HEADER")}(${EventsData?.length})`}</Header>
      {/* The key prop was missing; it was optional in React 17 (warning only), but is required for proper list rendering in React 19 */}
      {EventsData.length ? (
        EventsData.map((DataParamsInEvent, index) => (
          <OnGroundEventCard key={DataParamsInEvent.uuid || DataParamsInEvent.id || index} onClick={onEventCardClick} {...DataParamsInEvent} />
        ))
      ) : (
        <Card>
          <CardCaption>{t("COMMON_INBOX_NO_DATA")}</CardCaption>
        </Card>
      )}
    </div>
  );
};

export default EventsListOnGround;
