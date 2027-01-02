import {
  Card,
  CardSubHeader,
  CheckPoint,
  ConnectingCheckPoints,
  GreyOutText,
  Loader,
  DisplayPhotos,
  LinkButton,
} from "@djb25/digit-ui-react-components";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { LOCALIZATION_KEY } from "../constants/Localization";
import PendingAtLME from "./timelineInstances/pendingAtLme";
import PendingForAssignment from "./timelineInstances/PendingForAssignment";
import PendingForReassignment from "./timelineInstances/PendingForReassignment";
import Reopen from "./timelineInstances/reopen";
import Resolved from "./timelineInstances/resolved";
import Rejected from "./timelineInstances/rejected";
import StarRated from "./timelineInstances/StarRated";

const TLCaption = ({ data, comments }) => {
  const { t } = useTranslation();
  return (
    <div>
      {data?.date && <p>{data?.date}</p>}
      <p>{data?.name}</p>
      <p>{data?.mobileNumber}</p>
      {data?.source && <p>{t("ES_COMMON_FILED_VIA_" + data?.source.toUpperCase())}</p>}
    </div>
  );
};

const TimeLine = ({ isLoading, data, serviceRequestId, complaintWorkflow, rating, zoomImage, complaintDetails, ComplainMaxIdleTime }) => {
  const { t } = useTranslation();

  function zoomImageWrapper(imageSource, index, thumbnailsToShow) {
    let newIndex = thumbnailsToShow.thumbs?.findIndex((link) => link === imageSource);
    zoomImage((newIndex > -1 && thumbnailsToShow?.fullImage?.[newIndex]) || imageSource);
  }

  const totalTimelineLength = data?.timeline?.length;

  /* The first step of every complaint is that the citizen filed it */
  const timeline = useMemo(() => {
    const filed = data?.timeline?.filter(({ status }) => status === "PENDINGFORASSIGNMENT").at(-1);
    return filed ? [...data.timeline, { ...filed, performedAction: "FILED", status: "COMPLAINT_FILED" }] : data?.timeline;
  }, [data?.timeline]);
  const [showAllTimeline, setShowAllTimeline] = useState(false);
  const getCommentsInCustomChildComponent = ({ comment, thumbnailsToShow, auditDetails, assigner, status }) => {
    const captionDetails = {
      date: auditDetails?.lastModified,
      name: assigner?.name,
      mobileNumber: assigner?.mobileNumber,
      source: status == "COMPLAINT_FILED" ? complaintDetails?.audit.source : "",
    };
    return (
      <>
        {comment ? (
          <div>
            {comment?.map((e) => (
              <div className="TLComments" key={e}>
                <h3>{t("WF_COMMON_COMMENTS")}</h3>
                <p>{e}</p>
              </div>
            ))}
          </div>
        ) : null}
        {thumbnailsToShow?.thumbs?.length > 0 ? (
          <div className="TLComments">
            <h3>{t("CS_COMMON_ATTACHMENTS")}</h3>
            <DisplayPhotos
              srcs={thumbnailsToShow.thumbs}
              onClick={(src, index) => {
                zoomImageWrapper(src, index, thumbnailsToShow);
              }}
            />
          </div>
        ) : null}
        {captionDetails?.date ? <TLCaption data={captionDetails} comments={comment} /> : null}
      </>
    );
  };

  const toggleTimeline = () => {
    setShowAllTimeline((prev) => !prev);
  };
  const getCheckPoint = ({
    status,
    caption,
    auditDetails,
    timeLineActions,
    index,
    array,
    performedAction,
    comment,
    thumbnailsToShow,
    assigner,
    totalTimelineLength,
  }) => {
    const isCurrent = 0 === index;
    switch (status) {
      case "PENDINGFORREASSIGNMENT":
        return (
          <CheckPoint
            isCompleted={isCurrent}
            key={index}
            label={t(`CS_COMMON_${status}`)}
            customChild={getCommentsInCustomChildComponent({ comment, thumbnailsToShow, auditDetails, assigner })}
          />
        );

      case "PENDINGFORASSIGNMENT":
        const isFirstPendingForAssignment = totalTimelineLength - (index + 1) === 0 ? true : false;
        return (
          <PendingForAssignment
            key={index}
            isCompleted={isCurrent}
            text={t(`CS_COMMON_${status}`)}
            customChild={getCommentsInCustomChildComponent({
              comment,
              ...(isFirstPendingForAssignment ? { auditDetails } : { thumbnailsToShow, auditDetails }),
            })}
          />
        );

      case "PENDINGFORASSIGNMENT_AFTERREOPEN":
        return (
          <PendingForAssignment
            isCompleted={isCurrent}
            key={index}
            text={t(`CS_COMMON_${status}`)}
            customChild={getCommentsInCustomChildComponent({ comment, thumbnailsToShow, auditDetails, assigner })}
          />
        );

      case "PENDINGATLME":
        let { name, mobileNumber } = caption && caption.length > 0 ? caption[0] : { name: "", mobileNumber: "" };
        return (
          <PendingAtLME
            isCompleted={isCurrent}
            key={index}
            name={name}
            mobile={mobileNumber}
            customChild={getCommentsInCustomChildComponent({ comment, thumbnailsToShow, auditDetails, assigner })}
          />
        );

      case "RESOLVED":
        return (
          <Resolved
            key={index}
            isCompleted={isCurrent}
            action={complaintWorkflow.action}
            nextActions={index <= 1 && timeLineActions}
            complaintDetails={complaintDetails}
            ComplainMaxIdleTime={ComplainMaxIdleTime}
            //rating={index <= 1 && rating}
            serviceRequestId={serviceRequestId}
            reopenDate={Digit.DateUtils.ConvertTimestampToDate(auditDetails.lastModifiedTime)}
            customChild={getCommentsInCustomChildComponent({ comment, thumbnailsToShow, auditDetails, assigner })}
          />
        );
      case "REJECTED":
        return (
          <Rejected
            key={index}
            isCompleted={isCurrent}
            action={complaintWorkflow.action}
            nextActions={index <= 1 && timeLineActions}
            complaintDetails={complaintDetails}
            ComplainMaxIdleTime={ComplainMaxIdleTime}
            //rating={index <= 1 && rating}
            serviceRequestId={serviceRequestId}
            reopenDate={Digit.DateUtils.ConvertTimestampToDate(auditDetails.lastModifiedTime)}
            customChild={getCommentsInCustomChildComponent({ comment, thumbnailsToShow, auditDetails, assigner })}
          />
        );
      case "CLOSEDAFTERRESOLUTION":
        return (
          <CheckPoint
            isCompleted={isCurrent}
            key={index}
            label={t(`CS_COMMON_${status}`)}
            customChild={
              <div>
                {getCommentsInCustomChildComponent({ comment, thumbnailsToShow, auditDetails, assigner })}
                {rating ? <StarRated text={t("CS_ADDCOMPLAINT_YOU_RATED")} rating={rating} /> : null}
              </div>
            }
          />
        );

      // case "RESOLVE":
      // return (
      //   <Resolved
      //     action={complaintWorkflow.action}
      //     nextActions={timeLineActions}
      //     rating={rating}
      //     serviceRequestId={serviceRequestId}
      //     reopenDate={Digit.DateUtils.ConvertTimestampToDate(auditDetails.lastModifiedTime)}
      //   />
      // );
      case "COMPLAINT_FILED":
        return (
          <CheckPoint
            isCompleted={isCurrent}
            key={index}
            label={t("CS_COMMON_COMPLAINT_FILED")}
            customChild={getCommentsInCustomChildComponent({ comment, auditDetails, assigner, status })}
          />
        );

      default:
        return (
          <CheckPoint
            isCompleted={isCurrent}
            key={index}
            label={t(`CS_COMMON_${status}`)}
            customChild={getCommentsInCustomChildComponent({ comment, thumbnailsToShow, auditDetails, assigner, status })}
          />
        );
    }
  };

  return (
    <React.Fragment>
      <CardSubHeader>{t(`${LOCALIZATION_KEY.CS_COMPLAINT_DETAILS}_COMPLAINT_TIMELINE`)}</CardSubHeader>
      {timeline && totalTimelineLength > 0 ? (
        <ConnectingCheckPoints>
          {timeline
            .slice(0, showAllTimeline ? timeline.length : 2)
            .map(
              ({ status, caption, auditDetails, timeLineActions, performedAction, wfComment: comment, thumbnailsToShow, assigner }, index, array) => {
                return getCheckPoint({
                  status,
                  caption,
                  auditDetails,
                  timeLineActions,
                  index,
                  array,
                  performedAction,
                  comment,
                  thumbnailsToShow,
                  assigner,
                  totalTimelineLength,
                });
              },
            )}
        </ConnectingCheckPoints>
      ) : (
        <Loader />
      )}
      {timeline?.length > 2 && <LinkButton label={showAllTimeline ? t("PGR_SHOW_LESS", "Show fewer steps") : t("PGR_SHOW_ALL_STEPS", "Show all steps")} onClick={toggleTimeline}></LinkButton>}
    </React.Fragment>
  );
};

export default TimeLine;
