import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { EmptyState, Loader, SubmitBar } from "@djb25/digit-ui-react-components";
import MyApplication from "./MyApplication";

export const MyApplications = () => {
  const { t } = useTranslation();
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const user = Digit.UserService.getUser()?.info;
  const mobileNumber = user?.mobileNumber || (user?.userName?.match(/^[0-9]{10}$/) ? user.userName : undefined);
  const { isLoading, isError, data } = Digit.Hooks.fsm.useSearchAll(tenantId, { mobileNumber, limit: 100 });

  /* A failed search comes back as one row without an application number */
  const answer = data?.data?.table || [];
  const applications = answer.filter((application) => application?.applicationNo);
  const hasFailed = isError || answer.length > applications.length;

  const applyButton = (
    <Link to="/digit-ui/citizen/fsm/new-application">
      <SubmitBar label={t("CS_HOME_APPLY_FOR_DESLUDGING", "Apply for Desludging")} />
    </Link>
  );

  const renderList = () => {
    if (isLoading) return <Loader type="list" />;

    if (applications.length)
      return (
        <div className="record-page__list">
          {applications.map((application) => (
            <MyApplication key={application.applicationNo} application={application} />
          ))}
        </div>
      );

    if (hasFailed) return <EmptyState title={t("FSM_APPLICATIONS_ERROR", "Your applications could not be loaded. Please try again.")} />;

    return (
      <EmptyState
        title={t("CS_MYAPPLICATIONS_NO_APPLICATION", "No Applications Found")}
        text={t("CS_EMPTY_APPLICATIONS_HINT", "Applications you submit will appear here.")}
      >
        {applyButton}
      </EmptyState>
    );
  };

  return (
    <div className="record-page">
      <section className="record-page__head">
        <div className="record-page__row">
          <div>
            <h1 className="record-page__title">{t("CS_FSM_APPLICATION_TITLE_MY_APPLICATION")}</h1>
            <p className="record-page__text">{t("FSM_HOME_MY_APPLICATIONS_DESC", "Track the requests you made")}</p>
          </div>
          {applications.length > 0 && applyButton}
        </div>
      </section>

      {renderList()}
    </div>
  );
};
