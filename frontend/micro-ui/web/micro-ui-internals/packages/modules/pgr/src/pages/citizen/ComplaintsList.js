import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { EmptyState, Loader, SubmitBar } from "@djb25/digit-ui-react-components";
import { LOCALE } from "../../constants/Localization";
import Complaint from "../../components/Complaint";

/* These texts keep their line breaks as the two characters \n */
const getLines = (text) => text.split("\\n").map((line) => line.trim());

export const ComplaintsList = () => {
  const { t } = useTranslation();
  const { path } = Digit.Hooks.useModuleBasePath();
  const user = Digit.UserService.getUser();
  const mobileNumber = user.mobileNumber || user?.info?.mobileNumber || user?.info?.userInfo?.mobileNumber;
  const tenantId = Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code || Digit.ULBService.getCurrentTenantId();
  const { isLoading, error, data, revalidate } = Digit.Hooks.pgr.useComplaintsListByMobile(tenantId, mobileNumber);
  const complaints = data?.ServiceWrappers;

  useEffect(() => {
    revalidate();
  }, []);

  const fileButton = (
    <Link to={`${path}/create-complaint/complaint-type`}>
      <SubmitBar label={t("CS_COMMON_FILE_A_COMPLAINT")} />
    </Link>
  );

  const renderList = () => {
    if (isLoading) return <Loader type="list" />;

    if (error || !complaints) return <EmptyState title={getLines(t(LOCALE.ERROR_LOADING_RESULTS)).join(" ")} />;

    if (!complaints.length) {
      const [title, ...text] = getLines(t(LOCALE.NO_COMPLAINTS));
      return (
        <EmptyState title={title} text={text.join(" ")}>
          {fileButton}
        </EmptyState>
      );
    }

    return (
      <div className="record-page__list">
        {complaints.map(({ service }) => (
          <Complaint key={service.serviceRequestId} data={service} path={path} />
        ))}
      </div>
    );
  };

  return (
    <div className="record-page">
      <section className="record-page__head">
        <div className="record-page__row">
          <div>
            <h1 className="record-page__title">{t(LOCALE.MY_COMPLAINTS)}</h1>
            <p className="record-page__text">{t("PGR_HOME_MY_COMPLAINTS_DESC", "Track the complaints you made")}</p>
          </div>
          {complaints?.length > 0 && fileButton}
        </div>
      </section>

      {renderList()}
    </div>
  );
};
