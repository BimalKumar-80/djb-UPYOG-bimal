import { Loader } from "@djb25/digit-ui-react-components";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";

const Icons = {
    Check: ({ size = 16 }) => (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
    ),
    FileUp: ({ size = 16 }) => (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="12" y2="12" /><line x1="15" y1="15" x2="12" y2="12" /></svg>
    ),
    Send: ({ size = 16 }) => (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
    ),
    XCircle: ({ size = 18 }) => (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></svg>
    ),
    ArrowRight: ({ size = 14 }) => (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
    )
};

const WORKFLOW_SEARCH_URL = "/egov-workflow-v2/egov-wf/process/_search";
const ACTIVITY_LIMIT = 10;
const CARD_LIMIT = 3;

const ACTION_STYLES = [
  { pattern: /REJECT|CANCEL|CLOSE/, name: "rejected", Icon: Icons.XCircle },
  { pattern: /APPROVE|ACTIVATE|COMPLETE|VERIFY|RESOLVE|PAY/, name: "done", Icon: Icons.Check },
  { pattern: /FORWARD|ASSIGN|SEND/, name: "moved", Icon: Icons.Send },
];
const DEFAULT_STYLE = { name: "new", Icon: Icons.FileUp };

const getActionStyle = (action = "") => ACTION_STYLES.find(({ pattern }) => pattern.test(action)) || DEFAULT_STYLE;

const toWords = (code = "") => {
  const words = code.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

// The last key is shown as it is when no text is set for the action
const getActionText = (t, { businessService = "", action }) =>
  t([`WF_EMPLOYEE_${businessService.toUpperCase()}_${action}`, `WF_${businessService.toUpperCase()}_${action}`, toWords(action)]);

const getTimeText = (epoch) => `${Digit.DateUtils.ConvertEpochToDate(epoch)} ${Digit.DateUtils.ConvertEpochToTimeInHours(epoch)}`;

const ActivityItem = ({ activity, t, onClick }) => {
  const { name, Icon } = getActionStyle(activity.action);
  return (
    <div className={`ra-compact-item${onClick ? " ra-compact-item-link" : ""}`} onClick={onClick}>
      <div className={`ra-icon-circle ra-icon-${name}`}>
        <Icon size={16} />
      </div>
      <div className="ra-compact-text">
        <span className="ra-compact-title">{`${activity.businessId} - ${getActionText(t, activity)}`}</span>
        <span className="ra-compact-time">{getTimeText(activity.auditDetails?.lastModifiedTime)}</span>
      </div>
    </div>
  );
};

/**
 * Latest workflow steps on the applications the logged-in employee can work on
 */
const RecentActivity = () => {
  const { t } = useTranslation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const tenantId = Digit.ULBService.getCurrentTenantId();

  const { isLoading, data } = Digit.Hooks.useCustomAPIHook(WORKFLOW_SEARCH_URL, { tenantId, limit: ACTIVITY_LIMIT, offset: 0 });
  const activities = data?.ProcessInstances || [];
  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  const renderCardBody = () => {
    if (isLoading) return <Loader type="list" rows={3} />;
    if (!activities.length) return <div className="ra-empty">{t("ES_COMMON_NO_DATA")}</div>;
    return activities.slice(0, CARD_LIMIT).map((activity) => <ActivityItem key={activity.id} activity={activity} t={t} onClick={openModal} />);
  };

  return (
    <React.Fragment>
      <div className="recent-activity-wrapper static-card ra-card">
        <div className="ra-header ra-card-header">
          <div className="ra-card-title">
            <div className="ra-header-square-icon"></div>
            <h3>{t("CS_HOME_RECENT_ACTIVITY", "Recent Activity")}</h3>
          </div>
          {activities.length > CARD_LIMIT && (
            <button type="button" className="ra-view-all" onClick={openModal}>
              {t("CS_HOME_VIEW_ALL", "View All")} <Icons.ArrowRight size={14} />
            </button>
          )}
        </div>
        <div className="compact-list">{renderCardBody()}</div>
      </div>

      {isModalOpen && (
        <div className="ra-modal-overlay" onClick={closeModal}>
          <div className="ra-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="ra-modal-header">
              <h3>{t("CS_HOME_ALL_RECENT_ACTIVITY", "All Recent Activity")}</h3>
              <button type="button" className="ra-modal-close" aria-label={t("CS_COMMON_CLOSE", "Close")} onClick={closeModal}>
                <Icons.XCircle size={24} />
              </button>
            </div>
            <div className="custom-modal-body ra-modal-list">
              {activities.map((activity) => (
                <ActivityItem key={activity.id} activity={activity} t={t} />
              ))}
            </div>
          </div>
        </div>
      )}
    </React.Fragment>
  );
};

export default RecentActivity;
