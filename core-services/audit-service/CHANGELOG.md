Changelog
All notable changes to this module will be documented in this file.

1.1.2 - 2027-01-01
- _verify compares with the latest change of the record in every table, not with any one entry
- Records signed at the same moment no longer disturb each other's signature
- _create needs one of the roles in audit.log.create.roles, _test is removed
- All entries of one change get the same auditCorrelationId
- Deletes are recorded, and queries written in small letters
- A message that cannot be read no longer stops the service and fills the log, it is skipped
- When one Kafka message fails, the messages after it are still processed

1.1.1 - 2027-01-01
- Records without an audit rule are skipped, they no longer end in an error
- The data of records is no longer written to the log

1.1.0 - 2027-01-01
- Moved to Java 17 and Spring Boot 3.5.16
- JSON fields keep the form they had in the history and in the signature

1.0.0
Base version