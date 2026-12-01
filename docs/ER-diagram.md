# ER Diagram

Paste into https://mermaid.live to export as PNG for your slides.

```mermaid
erDiagram
    PROFILES ||--o{ COURSES : teaches
    PROFILES ||--o{ ENROLLMENTS : enrolls
    COURSES  ||--o{ ENROLLMENTS : has
    COURSES  ||--o{ SESSIONS : holds
    SESSIONS ||--|| SESSION_SECRETS : signs_with
    SESSIONS ||--o{ ATTENDANCE : records
    PROFILES ||--o{ ATTENDANCE : marks
    SESSIONS ||--o{ FLAGS : raises
    PROFILES ||--o{ FLAGS : triggers

    PROFILES {
        uuid id PK
        text full_name
        enum role "teacher|student"
        text roll_no UK
        text device_id
    }
    COURSES {
        uuid id PK
        text code
        text name
        uuid teacher_id FK
    }
    ENROLLMENTS {
        uuid course_id PK,FK
        uuid student_id PK,FK
    }
    SESSIONS {
        uuid id PK
        uuid course_id FK
        timestamptz ends_at
        float room_lat
        float room_lng
        int radius_m
        bool is_active
    }
    SESSION_SECRETS {
        uuid session_id PK,FK
        text secret
    }
    ATTENDANCE {
        uuid id PK
        uuid session_id FK
        uuid student_id FK
        float distance_m
        float accuracy_m
        text device_id
    }
    FLAGS {
        uuid id PK
        uuid session_id FK
        uuid student_id FK
        text reason
        jsonb details
    }
```

**Normalization:** 3NF. Enrollment is a junction table (M:N students-courses); attendance has a composite unique key (session, student); the secret is split out so it can be locked away by RLS.
