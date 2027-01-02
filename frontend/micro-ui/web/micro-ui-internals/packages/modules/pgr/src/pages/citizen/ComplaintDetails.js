import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Card, CardSubHeader, DisplayPhotos, EmptyState, ImageViewer, Loader, Row, StatusTable } from "@djb25/digit-ui-react-components";
import TimeLine from "../../components/TimeLine";

const WorkflowComponent = ({ complaintDetails, id, getWorkFlow, zoomImage }) => {
  const tenantId = Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code || complaintDetails.service.tenantId;
  let workFlowDetails = Digit.Hooks.useWorkflowDetails({ tenantId: tenantId, id, moduleCode: "PGR" });
  const { data: ComplainMaxIdleTime, isLoading: ComplainMaxIdleTimeLoading } = Digit.Hooks.pgr.useMDMS.ComplainClosingTime(tenantId?.split(".")[0]);

  useEffect(() => {
    getWorkFlow(workFlowDetails.data);
  }, [workFlowDetails.data]);

  useEffect(() => {
    workFlowDetails.revalidate();
  }, []);

  return (
    !workFlowDetails.isLoading && (
      <TimeLine
        data={workFlowDetails.data}
        serviceRequestId={id}
        complaintWorkflow={complaintDetails.workflow}
        rating={complaintDetails.audit.rating}
        zoomImage={zoomImage}
        complaintDetails={complaintDetails}
        ComplainMaxIdleTime={ComplainMaxIdleTime}
      />
    )
  );
};

const ComplaintDetailsPage = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const tenantId = Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code || Digit.ULBService.getCurrentTenantId(); // ToDo: fetch from state
  const { isLoading, isError, data: complaint, refetch } = Digit.Hooks.pgr.useComplaintDetails({ tenantId, id });
  const [photos, setPhotos] = useState({});
  const [openPhoto, setOpenPhoto] = useState(null);

  /* The officer may have acted since this page was last open */
  useEffect(() => {
    refetch();
  }, []);

  /* The photos that the citizen added to the complaint are with its first step */
  const onWorkFlowChange = (workflow) => {
    setPhotos(workflow?.timeline?.find(({ performedAction }) => performedAction === "APPLY")?.thumbnailsToShow || {});
  };

  if (isLoading) {
    return <Loader type="details" />;
  }

  if (isError || !complaint?.service) {
    return (
      <EmptyState
        title={t("PGR_COMPLAINT_NOT_FOUND", "Complaint not found")}
        text={t("PGR_COMPLAINT_NOT_FOUND_HINT", "Open it again from My Complaints, or try after some time.")}
      />
    );
  }

  const getText = (value) => (value ? t(value?.code || value) : "");

  return (
    <div className="record-page">
      <Card>
        <CardSubHeader>{t(`SERVICEDEFS.${complaint.audit.serviceCode.toUpperCase()}`)}</CardSubHeader>
        <StatusTable>
          {Object.entries(complaint.details).map(([label, value]) => (
            <Row key={label} label={t(label)} text={(Array.isArray(value) ? value.map(getText).filter(Boolean).join(", ") : getText(value)) || t("CS_NA")} />
          ))}
        </StatusTable>
        {photos.thumbs && <DisplayPhotos srcs={photos.thumbs} onClick={(source, index) => setOpenPhoto(photos.fullImage?.[index] || source)} />}
        {openPhoto && <ImageViewer imageSrc={openPhoto} onClose={() => setOpenPhoto(null)} />}
      </Card>
      <Card>
        <WorkflowComponent getWorkFlow={onWorkFlowChange} complaintDetails={complaint} id={id} zoomImage={setOpenPhoto} />
      </Card>
    </div>
  );
};

export default ComplaintDetailsPage;
