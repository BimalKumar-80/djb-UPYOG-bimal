package org.egov.wscalculation.meteraccount.repository;

import org.springframework.stereotype.Component;

@Component
public class MeterAccountQueryBuilder {

    public String insert() {
        return "INSERT INTO eg_ws_meteraccount ("
                + "id, tenantid, connectionno, oldconnectionno, consumeruuid, consumeremail, consumername, consumeraddress, categorycode, mobilenumber, "
                + "meternumber, metermodel, meterinstallationdate, accountactivationdate, zonelocation, "
                + "meterreaderkey, accountstatus, billingprofile, createdby, createdtime, lastmodifiedby, lastmodifiedtime) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?, ?, ?)";
    }


    public String registerIfAbsent() {
        return "INSERT INTO eg_ws_meteraccount ("
                + "id, tenantid, connectionno, oldconnectionno, consumeruuid, consumeremail, consumername, consumeraddress, categorycode, mobilenumber, "
                + "meternumber, metermodel, meterinstallationdate, accountactivationdate, zonelocation, "
                + "meterreaderkey, accountstatus, billingprofile, createdby, createdtime, lastmodifiedby, lastmodifiedtime) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?, ?, ?) "
                + "ON CONFLICT (tenantid, connectionno) DO NOTHING";
    }

    public String update() {
        return "UPDATE eg_ws_meteraccount SET consumername = ?, consumeraddress = ?, consumeruuid = ?, consumeremail = ?, "
                + "billingprofile = ?::jsonb, oldconnectionno = ?, categorycode = ?, mobilenumber = ?, meternumber = ?, "
                + "metermodel = ?, meterinstallationdate = ?, accountactivationdate = ?, zonelocation = ?, "
                + "meterreaderkey = ?, accountstatus = ?, lastmodifiedby = ?, lastmodifiedtime = ? "
                + "WHERE tenantid = ? AND connectionno = ? "
                + "AND lastmodifiedtime = ?";
    }
    public String findByTenantAndConnectionNo() {
        return "SELECT * FROM eg_ws_meteraccount WHERE tenantid = ? AND connectionno = ?";
    }

    public String searchBase() {
        return "SELECT * FROM eg_ws_meteraccount WHERE tenantid = ?";
    }

    public String countBase() {
        return "SELECT COUNT(*) FROM eg_ws_meteraccount WHERE tenantid = ?";
    }
}
