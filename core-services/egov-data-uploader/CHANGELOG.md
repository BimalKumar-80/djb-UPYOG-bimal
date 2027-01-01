# Changelog
All notable changes to this module will be documented in this file.

## 1.1.1 - 2027-01-01

- Job search passes its values to the database as parameters, and searches for all the given values, not only the first
- A message that cannot be read no longer stops the service and fills the log, it is skipped
- When one Kafka message fails, the messages after it are still processed

## 1.1.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- Dates from 27 to 31 December no longer get the next year
