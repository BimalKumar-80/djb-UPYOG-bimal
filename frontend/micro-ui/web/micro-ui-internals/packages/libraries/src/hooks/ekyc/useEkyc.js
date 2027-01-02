import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import useMutation from "../useMutation";

// search connection
export const useSearchConnection = ({ tenantId, details }, config = {}) => {
  const client = useQueryClient();

  const { isLoading, error, data } = useQuery({ queryKey:
    ["ekycSearchConnection", tenantId, details?.kno, details?.name, details?.fetchType], queryFn:
    () => Digit.EkycService.search_connection(details, tenantId), ...
    config }
  );

  return {
    isLoading,
    error,
    data,
    revalidate: () => client.invalidateQueries({ queryKey: ["ekycSearchConnection", tenantId, details?.kno, details?.name, details?.fetchType] })
  };
};

// get connection type
export const useGetPropertyType = (tenantId, config = {}) => {
  return Digit.Hooks.useCustomMDMS(tenantId, "ws-services-calculation", [{ name: "propertyTypeV2" }], config);
};

// get connection category
export const useGetConnectionTypeV2 = (tenantId, config = {}) => {
  return Digit.Hooks.useCustomMDMS(tenantId, "ws-services-calculation", [{ name: "connectionTypeV2" }], config);
};

// get user type
export const useGetUserType = (tenantId, config = {}) => {
  return Digit.Hooks.useCustomMDMS(tenantId, "ws-services-calculation", [{ name: "userTypeV2" }], config);
};

// get floor count
export const useGetFloorCount = (tenantId, config = {}) => {
  return Digit.Hooks.useCustomMDMS(tenantId, "ws-services-calculation", [{ name: "floorCount" }], config);
};

export const useEkycSurveyorDashboard = (data, params, config = {}) => {
  const { tenantId, offset, limit, status, surveyorId, ekycStatus, mrkey, address, consumerName, kno } = params;

  return useQuery({ queryKey:
    ["useEkycSurveyorDashboard", tenantId, offset, limit, status, surveyorId, ekycStatus, mrkey, address, consumerName, kno], queryFn:
    () =>
    Digit.EkycService.dashboard(data, {
      tenantId,
      offset,
      limit,
      status,
      surveyorId,
      ekycStatus,
      mrkey,
      address,
      consumerName,
      kno
    }),

    staleTime: 15000, // Cache for 15 seconds by default
    ...config }

  );
};

export const useEkycApplicationReview = (params, config = {}) => {
  return useMutation({ mutationFn: (data) => Digit.EkycService.application_review(data, params), ...config });
};

export const useEkycSearchReview = (data, params, config = {}) => {
  return useQuery({ queryKey: ["useEkycSearchReview", data, params], queryFn: () => Digit.EkycService.application_review(data, params), ...config });
};

export const useEkycApplicationUpdate = (tenantId, config = {}) => {
  return useMutation({ mutationFn: (data) => Digit.EkycService.application_update(data, tenantId), ...config });
};

export const useEkycApplicationApprove = (tenantId, config = {}) => {
  return useMutation({ mutationFn: (data) => Digit.EkycService.application_approve(data, tenantId), ...config });
};

// Migrated Hooks from EKYC Module
export const useEkycWorkflow = (tenantId, config = {}) => {
  return useMutation({ mutationFn: (data) => Digit.EkycService.application_approve(data, tenantId), ...config });
};

export const useEkycUpdate = (tenantId, config = {}) => {
  return useMutation({ mutationFn: (data) => Digit.EkycService.application_update(data, tenantId), ...config });
};

export const useInboxRouting = () => {
  const navigate = useNavigate();

  const routeToInbox = (targetRoute, filters) => {
    if (!targetRoute) return;

    const queryParams = new URLSearchParams();
    if (filters) {
      Object.keys(filters).forEach((key) => {
        if (filters[key] !== "ALL" && filters[key] !== undefined && filters[key] !== null) {
          queryParams.append(key, filters[key]);
        }
      });
    }

    const queryString = queryParams.toString();
    navigate(`${targetRoute}${queryString ? `?${queryString}` : ""}`);
  };

  return { routeToInbox };
};

export const useEkycAssignmentCreate = (config = {}) => {
  return useMutation({ mutationFn: (data) => Digit.EkycService.assignment_create(data), ...config });
};

export const useEkycAssignmentReassign = (config = {}) => {
  return useMutation({ mutationFn: (data) => Digit.EkycService.assignment_reassign(data), ...config });
};

export const useEkycAssignmentProgress = (params = {}, config = {}) => {
  const { enabled, keepPreviousData: shouldKeepPreviousData, staleTime, select, onSuccess, onError, ...apiParams } = params || {};
  const { keepPreviousData: configKeepPreviousData, onSuccess: _onSuccess, onError: _onError, ...restConfig } = config || {};

  const effectiveVendorId = apiParams.vendorId || (apiParams.vendorIds && apiParams.vendorIds.length > 0 ? apiParams.vendorIds[0] : undefined);

  const user = Digit.SessionStorage.get("User")?.info;
  const userRoles = user?.roles?.map((r) => r.code) || [];
  const isRestrictedRole = userRoles.some((role) => ["EMPLOYEE", "SUPERUSER", "EKYC_ZRO", "EE", "AE", "JE"].includes(role));

  const shouldEnable = enabled !== false && (!isRestrictedRole || !!effectiveVendorId);

  const queryConfig = {
    enabled: shouldEnable,
    placeholderData: shouldKeepPreviousData || configKeepPreviousData ? keepPreviousData : undefined,
    staleTime,
    select,
    ...restConfig
  };

  Object.keys(queryConfig).forEach((key) => queryConfig[key] === undefined && delete queryConfig[key]);

  return useQuery({ queryKey: ["useEkycAssignmentProgress", apiParams], queryFn: () => Digit.EkycService.assignment_progress({ includeHierarchy: true, ...apiParams }),
    staleTime: 20000, // Cache for 20 seconds by default
    ...queryConfig }
  );
};

export const useEkycApplicationList = (data, params, config = {}) => {
  const { tenantId, offset, limit } = params;

  return useQuery({ queryKey:
    ["useEkycApplicationList", tenantId, offset, limit, data], queryFn:
    () =>
    Digit.EkycService.application_list({
      kno: null,
      ekycStatus: null,
      zoneName: null,
      assembly: null,
      ward: null,
      pincode: null,
      mrkey: null,
      surveyorId: null,
      fetchFilterOptions: null,
      ...data,
      tenantId,
      offset,
      limit
    }),

    staleTime: 10000, // Cache for 10 seconds by default
    ...config }

  );
};
