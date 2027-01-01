package org.egov.infra.mdms.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egov.MDMSApplicationRunnerImpl;
import org.egov.infra.mdms.utils.MDMSConstants;
import org.egov.mdms.model.MasterDetail;
import org.egov.mdms.model.MdmsCriteriaReq;
import org.egov.mdms.model.ModuleDetail;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;

import lombok.extern.slf4j.Slf4j;
import net.minidev.json.JSONArray;

@Service
@Slf4j
public class MDMSService {
    public Map<String, Map<String, JSONArray>> searchMaster(MdmsCriteriaReq mdmsCriteriaReq) {

        Map<String, Map<String, Map<String, JSONArray>>> tenantIdMap = MDMSApplicationRunnerImpl.getTenantMap();

        String tenantId = mdmsCriteriaReq.getMdmsCriteria().getTenantId();

        Map<String, Map<String, JSONArray>> stateLevel = null;
        Map<String, Map<String, JSONArray>> ulbLevel = null;

        if (tenantId.contains(".")) {
            String array[] = tenantId.split("\\.");
            stateLevel = tenantIdMap.get(array[0]);
            ulbLevel = tenantIdMap.get(tenantId);
            if (ulbLevel == null)
                throw new CustomException("Invalid_tenantId.MdmsCriteria.tenantId", "Invalid Tenant Id");
        } else {
            stateLevel = tenantIdMap.get(tenantId);
            if (stateLevel == null)
                throw new CustomException("Invalid_tenantId.MdmsCriteria.tenantId", "Invalid Tenant Id");
        }

        List<ModuleDetail> moduleDetails = mdmsCriteriaReq.getMdmsCriteria().getModuleDetails();
        Map<String, Map<String, JSONArray>> responseMap = new HashMap<>();
        for (ModuleDetail moduleDetail : moduleDetails) {
            List<MasterDetail> masterDetails = moduleDetail.getMasterDetails();

            if (!hasModule(stateLevel, moduleDetail.getModuleName()) && !hasModule(ulbLevel, moduleDetail.getModuleName()))
                continue;

            Map<String, JSONArray> finalMasterMap = new HashMap<>();

            for (MasterDetail masterDetail : masterDetails) {
                // JSONArray masterData = masters.get(masterDetail.getName());
                JSONArray masterData = null;
                try {
                    masterData = getMasterData(stateLevel, ulbLevel, moduleDetail.getModuleName(),
                            masterDetail.getName(), tenantId);
                } catch (Exception e) {
                    // TODO Auto-generated catch block
                    log.error("Exception occurred while reading master data", e);
                }
                if (masterData == null)
                    continue;

                if (masterDetail.getFilter() != null)
                    masterData = filterMaster(masterData, masterDetail.getFilter());

                finalMasterMap.put(masterDetail.getName(), masterData);
            }
            responseMap.put(moduleDetail.getModuleName(), finalMasterMap);
        }
        return responseMap;
    }

    private JSONArray getMasterData(Map<String, Map<String, JSONArray>> stateLevel,
                                    Map<String, Map<String, JSONArray>> ulbLevel, String moduleName, String masterName, String tenantId) throws Exception {

        Map<String, Map<String, Object>> masterConfigMap = MDMSApplicationRunnerImpl.getMasterConfigMap();

        Map<String, Object> moduleData = masterConfigMap.get(moduleName);
        Boolean isStateLevel = false;

        Object masterData = null;
        ObjectMapper mapper = new ObjectMapper();
        if (moduleData != null)
            masterData = moduleData.get(masterName);

        if (null != masterData) {
            try {
                isStateLevel = JsonPath.read(mapper.writeValueAsString(masterData),
                        MDMSConstants.STATE_LEVEL_JSONPATH);
            } catch (Exception e) {
                log.error("Error while determining state level, falling back to false state.");
                isStateLevel = false;
            }
        }
        log.info("MasterName... " + masterName + "isStateLevelConfiguration.." + isStateLevel);
        // A master the city does not have is taken from the state, as in mdms-v2
        JSONArray ulbMaster = isStateLevel ? null : getMaster(ulbLevel, moduleName, masterName);
        return ulbMaster != null ? ulbMaster : getMaster(stateLevel, moduleName, masterName);
    }

    private boolean hasModule(Map<String, Map<String, JSONArray>> tenantData, String moduleName) {
        return tenantData != null && tenantData.get(moduleName) != null;
    }

    private JSONArray getMaster(Map<String, Map<String, JSONArray>> tenantData, String moduleName, String masterName) {
        return hasModule(tenantData, moduleName) ? tenantData.get(moduleName).get(masterName) : null;
    }

    public JSONArray filterMaster(JSONArray masters, String filterExp) {
        JSONArray filteredMasters = JsonPath.read(masters, filterExp);
        return filteredMasters;
    }
}
