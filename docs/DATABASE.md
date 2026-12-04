# Database design

The modeling proposal uses normalized PostgreSQL relations and profile-scoped references. Use typed content tables for domain fields, shared publication/review metadata where appropriate, foreign and unique keys, timestamped changes, indexes justified by queries, and transaction boundaries for publication and audit writes. Design storage as private by default. Apply explicitly scoped grants and RLS, including checks against direct Data API and storage access.

```mermaid
erDiagram
    PROFILE ||--o{ PROFILE_TRANSLATION : localizes
    PROFILE ||--o{ PROFESSIONAL_LINK : owns
    PROFILE ||--o{ CONTENT_ITEM : manages
    CONTENT_ITEM ||--o{ CONTENT_VERSION : versions
    CONTENT_ITEM ||--o{ CONTENT_REVIEW : reviews
    CONTENT_ITEM ||--o{ CONTENT_MEDIA : links
    MEDIA_ASSET ||--o{ CONTENT_MEDIA : referenced_by
    DOCUMENT ||--o{ SHARE_LINK : grants
    MEDIA_ASSET ||--o{ DOCUMENT : stores
    CV_PROFILE ||--o{ CV_SECTION : orders
    CV_PROFILE ||--o{ CV_EXPORT : produces
    DOCUMENT ||--o{ CV_EXPORT : delivers
    AUDIENCE_PROFILE ||--o{ AUDIENCE_CONTENT : selects
    CONTENT_ITEM ||--o{ AUDIENCE_CONTENT : selected_in
```

Domain tables cover education, skills, languages, organizations, experience, volunteering, leadership, projects, technologies and metrics, research, papers, articles, credentials, achievements, conferences, timeline events and gallery. Additional domains cover site and appearance settings, page sections and featured content, CV templates, contact messages, audit logs, GitHub import staging, AI source approvals and backup metadata.

The diagram is conceptual. Phase 04 establishes physical schema, approved migrations, index and access tests after the [isolation gate](SUPABASE_ISOLATION.md). SQL migrations remain versioned. Database backups and protected objects are stored and restored under separate operational controls.
