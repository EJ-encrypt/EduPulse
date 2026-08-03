# EduPulse

# Database Design Document (DDD)

**Document Version:** 1.0

**Product Name:** EduPulse

**Company:** Abbey Technologies 

**Document Type:** Database Design Document

**Prepared By:** Emmanuel Abbey

**Date:** August 2026

**Status:** Draft Version 1.0

---

# Table of Contents

1. Introduction

2. Database Design Principles

3. Database Technology

4. Entity Relationship Overview

5. Core Entities

6. Entity Definitions

7. Database Relationships

8. Data Security and Isolation

9. Indexing Strategy

10. Data Lifecycle Management

11. Future Database Enhancements

---

# 1. Introduction

This Database Design Document defines the structure, relationships, and management strategy of the EduPulse database.

The database is designed to support a scalable, multi-tenant Academic Intelligence Platform capable of serving multiple schools while maintaining strict data isolation.

The database will store:

* School information
* User accounts
* Academic structures
* Assessments
* Student performance data
* Analytics information
* Predictions
* Notifications
* System records

---

# 2. Database Design Principles

The EduPulse database follows these principles:

## Multi-Tenancy

Every school operates as an independent tenant.

School data must never be visible across different institutions.

---

## Data Integrity

Relationships between records must be enforced through:

* Primary keys
* Foreign keys
* Constraints
* Validation rules

---

## Scalability

The database must support:

* Thousands of students
* Millions of assessment responses
* Long-term academic records

---

## Analytics Readiness

The structure must support:

* Performance analysis
* Trend analysis
* Prediction models
* Reporting

---

## Security

Sensitive student information must be protected through:

* Access control
* Encryption
* Audit logging

---

# 3. Database Technology

Primary Database:

PostgreSQL

ORM:

Prisma

Database Features Used:

* Relational modelling
* Foreign keys
* Indexing
* Transactions
* Full-text search capability
* JSON storage where appropriate

---

# 4. Entity Relationship Overview

High-level relationship:

```
School
 |
 ├── Academic Years
 |
 ├── Users
 |      |
 |      ├── Administrators
 |      ├── Teachers
 |      ├── Students
 |      └── Parents
 |
 ├── Classes
 |
 ├── Subjects
 |
 ├── Assessments
 |
 ├── Questions
 |
 ├── Results
 |
 ├── Predictions
 |
 └── Reports
```

---

# 5. Core Entities

EduPulse consists of the following primary entities:

## Tenant Management

* School
* Subscription
* School Settings

---

## User Management

* User
* Role
* Student Profile
* Teacher Profile
* Parent Profile

---

## Academic Management

* Academic Year
* Term
* Class
* Subject
* Teacher Assignment

---

## Assessment Management

* Assessment
* Question
* Question Option
* Student Attempt
* Student Answer
* Result

---

## Performance Intelligence

* Topic
* Student Topic Performance
* Achievement
* Prediction
* Recommendation

---

## Communication

* Notification
* Email Log
* Teacher Comment

---

## System Management

* Audit Log

---

# 6. Entity Definitions

---

# 6.1 School Entity

Represents a school registered on EduPulse.

Attributes:

| Field     | Description       |
| --------- | ----------------- |
| id        | Unique identifier |
| name      | School name       |
| address   | School location   |
| email     | Official email    |
| phone     | Contact number    |
| logo      | School branding   |
| status    | Active/Suspended  |
| createdAt | Registration date |

Relationships:

One school has many:

* Users
* Classes
* Subjects
* Assessments
* Academic years

---

# 6.2 User Entity

Central authentication entity.

Stores all platform users.

Attributes:

| Field        | Description        |
| ------------ | ------------------ |
| id           | Unique identifier  |
| schoolId     | Associated school  |
| name         | Full name          |
| email        | Login email        |
| passwordHash | Encrypted password |
| role         | User role          |
| status       | Account status     |
| createdAt    | Creation date      |

Roles:

* Super Administrator
* School Administrator
* Teacher
* Student
* Parent

---

# 6.3 Student Profile Entity

Stores student-specific information.

Attributes:

| Field           | Description         |
| --------------- | ------------------- |
| id              | Unique identifier   |
| userId          | Linked user account |
| admissionNumber | School identifier   |
| classId         | Current class       |
| parentId        | Parent relationship |
| dateOfBirth     | Student DOB         |
| enrollmentDate  | Admission date      |

---

# 6.4 Teacher Profile Entity

Stores teacher information.

Attributes:

| Field          | Description         |
| -------------- | ------------------- |
| id             | Unique identifier   |
| userId         | Linked user account |
| employeeNumber | Staff ID            |
| specialization | Teaching area       |

---

# 6.5 Parent Profile Entity

Stores parent information.

Attributes:

| Field        | Description         |
| ------------ | ------------------- |
| id           | Unique identifier   |
| userId       | Linked account      |
| relationship | Parent relationship |

---

# 6.6 Class Entity

Represents academic classes.

Examples:

JHS 1A

JHS 2B

JHS 3A

Attributes:

| Field          | Description       |
| -------------- | ----------------- |
| id             | Unique identifier |
| schoolId       | School owner      |
| name           | Class name        |
| academicYearId | Academic period   |

---

# 6.7 Subject Entity

Represents academic subjects.

Examples:

* Mathematics
* English
* Science
* Social Studies

Attributes:

| Field    | Description  |
| -------- | ------------ |
| id       | Identifier   |
| schoolId | School       |
| name     | Subject name |

---

# 6.8 Teacher Assignment Entity

Maps teachers to subjects and classes.

Attributes:

| Field     | Description |
| --------- | ----------- |
| id        | Identifier  |
| teacherId | Teacher     |
| subjectId | Subject     |
| classId   | Class       |

---

# 6.9 Assessment Entity

Represents quizzes, past questions, and mocks.

Assessment Types:

* Teacher Quiz
* Past Question
* Revision Practice
* Mock Examination

Attributes:

| Field     | Description     |
| --------- | --------------- |
| id        | Identifier      |
| createdBy | Teacher         |
| subjectId | Subject         |
| type      | Assessment type |
| title     | Assessment name |
| duration  | Time limit      |
| status    | Draft/Published |
| createdAt | Date            |

---

# 6.10 Question Entity

Stores assessment questions.

Attributes:

| Field        | Description |
| ------------ | ----------- |
| id           | Identifier  |
| assessmentId | Assessment  |
| questionText | Question    |
| topicId      | Topic       |
| marks        | Weight      |

---

# 6.11 Question Option Entity

Stores MCQ choices.

Attributes:

| Field      | Description    |
| ---------- | -------------- |
| id         | Identifier     |
| questionId | Question       |
| optionText | Choice         |
| isCorrect  | Correct answer |

---

# 6.12 Student Attempt Entity

Represents a student's attempt.

Attributes:

| Field        | Description     |
| ------------ | --------------- |
| id           | Identifier      |
| studentId    | Student         |
| assessmentId | Assessment      |
| score        | Obtained score  |
| percentage   | Percentage      |
| submittedAt  | Submission time |

---

# 6.13 Student Answer Entity

Stores individual responses.

Attributes:

| Field          | Description    |
| -------------- | -------------- |
| id             | Identifier     |
| attemptId      | Attempt        |
| questionId     | Question       |
| selectedAnswer | Student answer |
| correct        | Result         |

---

# 6.14 Topic Entity

Represents curriculum areas.

Example:

Mathematics:

* Algebra
* Geometry
* Probability

Attributes:

| Field     | Description |
| --------- | ----------- |
| id        | Identifier  |
| subjectId | Subject     |
| name      | Topic       |

---

# 6.15 Student Topic Performance Entity

Stores topic mastery.

Attributes:

| Field        | Description |
| ------------ | ----------- |
| id           | Identifier  |
| studentId    | Student     |
| topicId      | Topic       |
| masteryScore | Percentage  |
| updatedAt    | Last update |

---

# 6.16 Mock Result Entity

Stores manually entered examination results.

Attributes:

| Field       | Description |
| ----------- | ----------- |
| id          | Identifier  |
| studentId   | Student     |
| subjectId   | Subject     |
| grade       | Grade 1-9   |
| examination | Mock name   |

---

# 6.17 Prediction Entity

Stores predicted academic outcomes.

Attributes:

| Field          | Description    |
| -------------- | -------------- |
| id             | Identifier     |
| studentId      | Student        |
| subjectId      | Subject        |
| predictedGrade | Grade          |
| confidence     | Accuracy level |
| generatedAt    | Date           |

---

# 6.18 Teacher Comment Entity

Stores academic feedback.

Attributes:

| Field     | Description |
| --------- | ----------- |
| id        | Identifier  |
| teacherId | Teacher     |
| studentId | Student     |
| comment   | Feedback    |
| createdAt | Date        |

---

# 6.19 Achievement Entity

Stores student badges.

Examples:

* Mathematics Master
* Quiz Champion
* Improvement Award

Attributes:

| Field     | Description |
| --------- | ----------- |
| id        | Identifier  |
| studentId | Student     |
| badgeName | Achievement |
| awardedAt | Date        |

---

# 6.20 Notification Entity

Stores system notifications.

Attributes:

| Field      | Description        |
| ---------- | ------------------ |
| id         | Identifier         |
| userId     | Recipient          |
| title      | Notification title |
| message    | Content            |
| readStatus | Status             |

---

# 6.21 Audit Log Entity

Tracks important system activities.

Attributes:

| Field     | Description |
| --------- | ----------- |
| id        | Identifier  |
| userId    | Actor       |
| action    | Activity    |
| timestamp | Time        |

---

# 7. Database Relationships

Important relationships:

School → Users

One school has many users.

---

Teacher → Assessments

One teacher creates many assessments.

---

Student → Attempts

One student has many assessment attempts.

---

Assessment → Questions

One assessment contains many questions.

---

Question → Options

One question contains many choices.

---

Student → Predictions

One student has many predicted grades.

---

Student → Comments

One student has many teacher comments.

---

# 8. Data Security and Isolation

Every business entity must contain a school identifier where applicable.

Example:

```
Student
 |
schoolId
```

All queries must filter by tenant.

Example:

A teacher from School A must never access School B students.

---

# 9. Indexing Strategy

Indexes shall be created on:

* User email
* Student admission number
* School ID
* Assessment ID
* Subject ID
* Student ID
* Created dates

This improves:

* Login speed
* Reports
* Analytics queries

---

# 10. Data Lifecycle Management

The system shall support:

* Academic year archiving
* Historical performance storage
* Secure deletion policies
* Data export
* Backup restoration

---

# 11. Future Database Enhancements

Future versions may introduce:

* Data warehouse
* Machine learning feature store
* Advanced analytics database
* Real-time analytics engine

---

# End of Document
