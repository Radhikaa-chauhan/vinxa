# VINXA
## Product Requirements Document (PRD) and Engineering Architecture

**Version:** 2.0  
**Product:** VINXA Web  
**Document type:** Product Requirements + Technical Architecture + Hackathon Implementation Plan  
**Primary objective:** Build the complete VINXA product with its original feature set, using a cost-efficient, modular, and easily deployable engineering approach.

---

# 1. Product Overview

## 1.1 What is VINXA?

VINXA is an AI-powered meeting intelligence platform that works alongside existing communication tools such as Google Meet, Zoom, Microsoft Teams, Discord, and in-person conversations.

VINXA is not a video conferencing application. It does not create meeting rooms, host video calls, or replace existing communication platforms.

Instead, VINXA acts as an intelligent layer over conversations.

It captures audio with appropriate user consent, converts speech into text, identifies different speakers, extracts important information, and transforms conversations into structured, searchable knowledge.

The platform helps users understand what happened in a conversation, what decisions were made, who is responsible for which tasks, and what was discussed in previous meetings.

### Core product pipeline

**Conversation → Audio Capture → Live Transcription → Speaker Identification → AI Processing → Structured Knowledge → Searchable Meeting Memory**

The resulting information includes:

- Live transcript.
- Speaker identification and speaker labels.
- Executive and detailed summaries.
- Decisions and conclusions.
- Action items, owners, and deadlines.
- Topic segmentation.
- Searchable meeting history.
- AI chat over previous meetings.
- Exportable meeting records.

## 1.2 Problem Statement

Meetings and conversations generate valuable information, but much of it is lost because:

- Participants forget important decisions.
- People cannot effectively participate while taking notes.
- Action items are not properly documented or assigned.
- Meeting discussions are scattered across different platforms.
- Searching old conversations is difficult.
- Teams repeatedly discuss topics because they cannot easily retrieve previous decisions.
- Important context is lost when team members change or projects continue over time.

VINXA addresses these problems by converting spoken conversations into structured and reusable knowledge.

## 1.3 Product Vision

To build an intelligent conversation layer that captures, understands, organizes, and remembers information from everyday conversations.

VINXA should eventually become a centralized memory system for meetings, lectures, interviews, client discussions, and collaborative work.

## 1.4 Target Users

| User | Primary use case |
|---|---|
| Startup teams and project managers | Decisions, responsibilities, and action tracking |
| Students | Lecture transcription and searchable study notes |
| Interviewers and recruiters | Interview records and structured candidate notes |
| Freelancers and consultants | Client meeting records and follow-ups |
| Distributed teams | Meeting memory and cross-meeting knowledge retrieval |

## 1.5 Product Goals

1. Capture conversations through microphone and supported browser audio sources.
2. Provide real-time speech-to-text transcription.
3. Identify speakers and associate transcript segments with them.
4. Generate meaningful summaries, decisions, and action items.
5. Organize conversations into searchable topics and sessions.
6. Allow users to retrieve information through semantic search.
7. Provide AI-powered question answering over previous meetings.
8. Preserve meeting context through rolling summaries and meeting memory.
9. Support English, Hindi, and Hinglish conversations.
10. Provide complete user control over recording consent and stored data.

---

# 2. Product Scope and Feature Requirements

The original product scope is retained. The implementation sequence may change, but no original product capability is intentionally removed.

## 2.1 Feature Priority

### Core features

| ID | Feature | Priority |
|---|---|---|
| F1 | Audio capture | P0 |
| F2 | Real-time speech-to-text | P0 |
| F3 | Speaker detection and renaming | P0 |
| F4 | Live transcript panel | P0 |
| F5 | AI summary | P0 |
| F6 | Decision extraction | P0 |
| F7 | Action item extraction | P0 |
| F8 | Semantic search | P0 |
| F9 | Session management and history | P0 |
| F10 | Export in Markdown and PDF | P0 |
| F11 | Recording consent gate | P0 |
| F12 | Permanent data deletion | P0 |
| F13 | Dashboard | P1 |
| F14 | Topic detection | P1 |

### Additional capabilities

| ID | Feature | Priority |
|---|---|---|
| B1 | Chat with past meetings using RAG | Bonus |
| B2 | Live rolling summary | Bonus |
| B3 | Browser tab and system audio capture | Bonus |
| B4 | Audio file upload and transcription | Bonus |
| B5 | Hindi and Hinglish support | Bonus |
| B6 | Decision timeline | Bonus |
| B7 | Export to Notion, Slack, and email | Bonus |
| B8 | Chrome extension | Bonus |

These capabilities remain part of the product roadmap. Their implementation order will depend on dependencies and available time.

## 2.2 Non-Goals

VINXA will not:

- Host video meetings.
- Create or schedule meeting rooms.
- Replace Google Meet, Zoom, or Microsoft Teams.
- Provide a complete video conferencing system.
- Build a native mobile application in the initial web product.
- Implement enterprise SSO as part of the initial hackathon build.

---

# 3. Detailed Functional Requirements

## F1. Audio Capture

The user must be able to capture audio from supported sources.

### Requirements

- Start listening.
- Pause recording.
- Resume recording.
- Stop recording.
- Display a visible recording indicator.
- Display a live audio level meter.
- Request microphone permissions.
- Handle permission denial and unavailable microphones.
- Maintain audio stream state.
- Support microphone audio and browser-tab audio where supported.
- Support mixing microphone and tab audio when both are enabled.

### Technical approach

Use browser media APIs:

- `navigator.mediaDevices.getUserMedia()` for microphone access.
- `navigator.mediaDevices.getDisplayMedia()` for supported tab or system audio capture.
- `MediaRecorder` for audio recording and buffering.
- Web Audio API for audio analysis and mixing.

Begin with MediaRecorder for simplicity. Use AudioWorklet or PCM processing where the selected streaming provider requires it.

### Acceptance criteria

- Audio capture begins after permission is granted.
- Audio is sent to the transcription provider without unnecessary server-side buffering.
- Pausing stops audio transmission.
- Resuming continues the same session.
- The UI clearly indicates whether recording is active.
- Audio capture failures produce understandable error messages.

## F2. Real-Time Speech-to-Text

VINXA must display speech as it is spoken.

### Requirements

- Streaming transcription.
- Interim transcript results.
- Final transcript results.
- Timestamped transcript segments.
- Language detection where supported.
- Support for English, Hindi, and Hinglish.
- Persist final transcript segments.
- Handle temporary provider disconnections.

### Acceptance criteria

- Target transcription latency: approximately 1–2 seconds under normal network conditions.
- Interim text is visually distinguished from finalized text.
- Finalized segments are saved.
- A temporary connection failure does not silently discard already received transcript segments.
- The application can recover from a provider connection interruption where supported.

## F3. Speaker Detection and Renaming

VINXA must distinguish different speakers within a conversation.

### Requirements

- Use provider-supported speaker diarization.
- Assign labels such as Speaker 1 and Speaker 2.
- Associate transcript segments with speaker IDs.
- Allow users to rename speakers.
- Update the displayed name across all segments belonging to that speaker.
- Clearly communicate that automatic speaker identification may be imperfect.

### Acceptance criteria

- Alternating speakers are separated when the provider can distinguish them.
- Speaker labels are consistent within a session.
- Renaming a speaker updates all associated transcript segments.

## F4. Live Transcript Panel

Display the conversation as a readable transcript.

Each transcript segment should contain:

- Speaker label.
- Timestamp.
- Transcript text.
- Optional confidence score.

Additional capabilities:

- Automatic scrolling.
- Pause automatic scrolling.
- Copy transcript.
- View transcript after session completion.
- Navigate to a particular transcript timestamp.

## F5. AI Summary

Generate structured summaries after a meeting ends and whenever a user requests regeneration.

### Executive summary

- 3–5 important points.
- Main discussion outcomes.
- Important conclusions.

### Detailed summary

- Paragraph-based explanation.
- Important discussion context.
- Relevant decisions and outcomes.

### Acceptance criteria

- Generate summaries from the transcript rather than assumptions.
- Support typical meeting lengths.
- Display processing status.
- Allow regeneration.
- Handle longer transcripts through chunk-based summarization.

## F6. Decision Extraction

Decisions must be separate from general summaries.

Each decision should contain:

- Decision statement.
- Relevant speaker, if identifiable.
- Timestamp.
- Source transcript segment IDs.

Example:

**Decision:** Use PostgreSQL as the primary database.

**Source:** Transcript segment at 00:05:42.

The user must be able to navigate to the source segment.

## F7. Action Item Extraction

Extract concrete tasks that participants agree to perform.

Each action item should contain:

- Task description.
- Owner.
- Deadline.
- Status: OPEN or DONE.
- Source transcript segment.
- Timestamp.

Owner and deadline must remain empty when they are not explicitly stated.

### User operations

- Edit action items.
- Reassign owners.
- Update deadlines.
- Mark tasks complete.
- Reopen tasks.

## F8. Topic Detection

Automatically divide a conversation into meaningful topic sections.

Each topic should contain:

- Topic title.
- Start timestamp.
- End timestamp.
- Associated transcript segments.

Example:

Frontend discussion: 00:02–00:09.

Users should be able to navigate to the relevant section of the transcript.

## F9. Semantic Search

VINXA must support searching by meaning rather than exact keyword matching.

Example:

A user searches for:

"Which database did we agree to use?"

The system should retrieve the relevant discussion even if the transcript only contains:

"We will use PostgreSQL."

### Requirements

- Generate embeddings for transcript chunks.
- Store embeddings in PostgreSQL using pgvector.
- Generate embeddings for search queries.
- Retrieve semantically relevant results.
- Rank results by relevance.
- Support current-session and all-session search.
- Show session name, speaker, snippet, and timestamp.
- Navigate directly to the corresponding transcript segment.

## F10. Chat With Past Meetings (RAG)

Provide a conversational interface over meeting history.

Example questions:

- What deadlines were decided last week?
- Who owns the backend implementation?
- What did we discuss about the database?
- What decisions were made in the previous project meeting?

### Requirements

1. Convert the question into an embedding.
2. Retrieve relevant transcript chunks.
3. Retrieve related decisions and action items where appropriate.
4. Provide retrieved context to the LLM.
5. Generate an answer grounded in retrieved information.
6. Return source citations.
7. Indicate when the answer cannot be found in available meeting data.

The model must not invent answers.

## F11. Session Management

Users must be able to:

- Create a session.
- Set session title.
- Select session type.
- Start and end sessions.
- View session history.
- Open session details.
- Rename sessions.
- Delete sessions.

Supported session types:

- Client call.
- Lecture.
- Interview.
- Team meeting.
- Other.

Session statuses:

- LIVE
- PROCESSING
- READY
- FAILED

## F12. Dashboard

The dashboard should provide an overview of meeting activity.

### Components

- Recent sessions.
- Search bar.
- Total sessions.
- Total hours processed.
- Total action items extracted.
- Open action items.
- Quick access to create a new session.

## F13. Export

Users should be able to export meeting information.

### Markdown export

Include:

- Session information.
- Full transcript.
- Executive summary.
- Detailed summary.
- Decisions.
- Action items.
- Topics.

### PDF export

Include the same information in a clean, readable format.

Provide a one-click download experience.

## F14. Recording Consent

Before capturing audio, users must explicitly confirm:

"Everyone in this conversation has consented to being recorded and transcribed."

### Requirements

- Consent checkbox.
- Start button disabled until consent is provided.
- Store consent timestamp.
- Associate consent with the user and session.
- Record the consent statement.
- Verify consent on the server before creating a session or issuing an STT credential.

## F15. Data Deletion

Users must have control over their stored meeting information.

### Delete session

Permanently delete:

- Session information.
- Transcript segments.
- Speaker records.
- Summaries.
- Decisions.
- Action items.
- Topics.
- Embeddings.
- Chat history associated with that session.
- Stored audio files.

### Delete all user data

Provide an option in settings to permanently delete all data belonging to the user.

Deletion must remove the actual records and associated stored files, not merely hide them from the interface.

---

# 4. Non-Functional Requirements

## 4.1 Performance

| Requirement | Target |
|---|---|
| Live transcription latency | Approximately 1–2 seconds |
| Post-session intelligence | Target under 20 seconds for a typical 30-minute meeting |
| Dashboard loading | Fast initial rendering |
| Search | Responsive semantic retrieval |
| Transcript navigation | Open the relevant timestamp directly |

Targets depend on network quality, provider performance, transcript size, and model availability.

## 4.2 Reliability

- Handle provider connection interruptions.
- Maintain a local buffer of unsent audio where feasible.
- Persist received final transcript segments.
- Retry recoverable processing failures.
- Prevent duplicate processing jobs.
- Preserve processing state.
- Allow failed jobs to resume without unnecessarily repeating completed steps.

## 4.3 Security and Privacy

- Never expose secret API keys in frontend code.
- Verify authentication on protected endpoints.
- Verify resource ownership on every request.
- Use HTTPS.
- Enable Row Level Security in Supabase.
- Keep recordings in private storage.
- Use short-lived signed URLs where required.
- Validate all incoming requests.
- Apply explicit consent checks.
- Support actual data deletion.

## 4.4 AI Reliability

- Validate structured model output.
- Require evidence for extracted decisions and action items.
- Use transcript segment IDs as source references.
- Do not infer missing owners or deadlines.
- Prevent untrusted transcript content from overriding system instructions.
- Keep model-generated information editable by users.

## 4.5 Cost Efficiency

The system must be designed around a zero-budget hackathon constraint.

- Prefer free tiers and available trial credits.
- Avoid unnecessary infrastructure.
- Avoid training custom models.
- Use managed AI APIs.
- Limit redundant AI calls.
- Batch embeddings where supported.
- Cache reusable processing results.
- Apply session and request limits for the demo.
- Keep providers replaceable.

Free-tier quotas and availability must be checked before implementation. The product must not depend on a particular provider remaining free forever.

---

# 5. Engineering Strategy

The product remains the same. The engineering approach is optimized to reduce infrastructure complexity and deployment effort.

## 5.1 Architectural Principle

Build VINXA using a **modular monolith architecture with managed AI services**.

A modular monolith means that the application initially runs as one deployable application, but its internal code is divided into independent modules with clear responsibilities.

This avoids the operational overhead of managing multiple backend services during the hackathon.

It does not mean that all application logic should be placed inside one file or tightly coupled to one provider.

### Architecture principles

1. One primary Next.js application.
2. One PostgreSQL database.
3. One object storage service.
4. External AI providers accessed through server-side adapters or supported temporary credentials.
5. Clear separation between audio, transcription, AI processing, search, and session management.
6. Background processing designed to be resumable.
7. Provider-independent interfaces.
8. Security and authorization enforced at the backend.

## 5.2 Proposed Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | Next.js App Router | Application interface |
| Language | TypeScript | Frontend and backend |
| Styling | Tailwind CSS | Styling |
| Components | shadcn/ui | UI components |
| Backend | Next.js Route Handlers | APIs and server logic |
| Database | Supabase PostgreSQL | Persistent data |
| ORM | Prisma | Relational database operations |
| Vector search | pgvector | Semantic search and RAG |
| Authentication | Supabase Auth | User authentication |
| Object storage | Supabase Storage | Audio storage |
| Real-time STT | Streaming STT provider adapter | Live transcription and diarization |
| LLM | Configurable LLM provider | Summary and extraction |
| Embeddings | Configurable embedding provider | Semantic retrieval |
| Validation | Zod | Input and AI output validation |
| Deployment | Vercel | Frontend and API deployment |

Technology choices are implementation defaults, not permanent product dependencies.

## 5.3 AI Provider Abstraction

VINXA must not depend directly on one AI vendor throughout the codebase.

Create provider interfaces for the following capabilities:

### Speech-to-text interface

Responsibilities:

- Create temporary credentials where supported.
- Establish streaming connections.
- Receive interim transcript results.
- Receive finalized transcript results.
- Receive speaker diarization information.
- Handle provider errors and reconnection.

The selected implementation must support the real-time streaming requirement. A file-only transcription endpoint cannot be used as a replacement for live transcription.

### LLM interface

Responsibilities:

- Executive summary generation.
- Detailed summary generation.
- Decision extraction.
- Action item extraction.
- Topic detection.
- Rolling summary generation.
- RAG answer generation.

### Embedding interface

Responsibilities:

- Generate transcript embeddings.
- Generate decision and action item embeddings.
- Generate search query embeddings.

### Provider selection strategy

Select providers based on:

- Real-time streaming support.
- Speaker diarization support.
- Hindi and Hinglish performance.
- API availability.
- Free-tier or trial-credit availability.
- Latency.
- Maximum audio duration and request limits.
- Ease of deployment.

Do not assume that a free transcription provider supports every required capability. Verify the provider's current documentation and test it against the scripted demo before selecting it.

---

# 6. System Architecture

## 6.1 High-Level Architecture

```mermaid
flowchart TD
    U[User] --> FE[VINXA Next.js Application]

    FE --> AC[Audio Capture Module]
    FE --> API[Next.js API Layer]

    AC -->|Temporary credentials| API
    AC -->|Audio stream| STT[Streaming STT Provider]

    STT -->|Interim and final results| FE
    FE -->|Final transcript segments| API

    API --> AUTH[Authentication and Authorization]
    AUTH --> DB[(Supabase PostgreSQL)]

    API --> AI[AI Processing Pipeline]

    AI --> LLM[LLM Provider]
    AI --> EMB[Embedding Provider]

    AI --> DB
    API --> STORAGE[(Private Audio Storage)]

    DB --> SEARCH[Semantic Search]
    SEARCH --> RAG[RAG Retrieval]
    RAG --> LLM

    FE --> DASH[Dashboard and Meeting Memory]
```

## 6.2 Request and Processing Flow

### Live audio flow

1. User opens VINXA.
2. User creates a session.
3. User accepts recording consent.
4. Backend validates consent.
5. Browser requests microphone permission.
6. Backend issues short-lived transcription credentials where supported.
7. Browser connects to the STT provider.
8. Audio is streamed.
9. Provider returns interim and final transcript segments.
10. Browser displays transcript updates.
11. Finalized segments are persisted through authenticated APIs.
12. Speaker information and timestamps are associated with segments.

### Session completion flow

1. User clicks End Session.
2. Recording stops.
3. Final transcript segments are flushed and persisted.
4. Session status changes to PROCESSING.
5. Transcript is normalized and grouped.
6. Structured extraction generates summaries, decisions, action items, and topics.
7. Transcript chunks are created.
8. Embeddings are generated.
9. Data is stored in PostgreSQL and pgvector.
10. Session status changes to READY.
11. The user can view, search, chat, and export the results.

### Important implementation detail

Do not run a long-lived audio WebSocket through a Vercel serverless API route.

Use direct browser-to-provider streaming with short-lived credentials when supported.

If the chosen STT provider does not support temporary credentials or secure browser-side streaming, introduce a small streaming relay hosted on an appropriate service. Keep this as a replaceable infrastructure component rather than redesigning the product.

## 6.3 Background Processing Strategy

Summary generation, embedding generation, and indexing should not be tightly coupled to a single long-running HTTP request.

Use a resumable processing pipeline.

Suggested processing states:

```text
PENDING
   |
   v
TRANSCRIPT_READY
   |
   v
EXTRACTION_RUNNING
   |
   v
EMBEDDING_RUNNING
   |
   v
INDEXING_COMPLETE
   |
   v
READY
```

A failure should transition to FAILED with an error code and retry information.

### Hackathon implementation

Start with a database-backed job record and a small processing orchestrator.

- Save each processing step's status.
- Make steps idempotent.
- Retry only failed steps.
- Expose processing progress to the frontend.
- Avoid introducing Redis, Kafka, or a separate worker service unless actual workload or hosting limitations require them.

For longer processing workloads, use a supported background worker or queue service. Do not assume that a serverless request will remain alive indefinitely.

---

# 7. AI Processing Pipeline

## 7.1 During a Meeting

The live pipeline handles:

- Streaming transcription.
- Speaker diarization.
- Transcript rendering.
- Transcript persistence.
- Optional rolling summary generation.

### Rolling summary

Every 2–3 minutes, send newly finalized transcript segments along with the previous rolling summary to the LLM.

The model should update the summary rather than regenerate the entire meeting from scratch.

## 7.2 After a Meeting

Run the following processing stages:

### Stage 1: Transcript normalization

- Merge consecutive segments from the same speaker where appropriate.
- Preserve timestamps.
- Preserve speaker IDs.
- Retain source segment references.

### Stage 2: Structured extraction

Use one structured LLM operation where practical to generate:

- Executive summary.
- Detailed summary.
- Decisions.
- Action items.
- Topics.

Validate the output using Zod.

Retry once when the output is invalid, subject to provider limits.

### Stage 3: Transcript chunking

Split the transcript into chunks of approximately 200–400 words with controlled overlap.

Every chunk should retain:

- Session ID.
- User ID.
- Speaker information.
- Start and end timestamps.
- Source segment references.

### Stage 4: Embedding generation

Generate embeddings for:

- Transcript chunks.
- Decisions.
- Action items.

Store them in pgvector.

### Stage 5: Completion

Update session status to READY only when required processing steps are complete.

For long meetings, use hierarchical summarization:

1. Summarize individual 10–15 minute sections.
2. Combine section summaries.
3. Generate the overall meeting summary.

## 7.3 AI Prompt Design

The extraction system prompt must enforce the following principles:

- Use only the provided transcript.
- Never invent facts.
- Decisions must represent actual agreements or conclusions.
- Suggestions and unanswered questions must not be classified as decisions.
- Action items must represent concrete tasks.
- Owner and deadline must be null if not explicitly stated.
- Every decision and action item must reference real transcript segment IDs.
- Topics must contain valid start and end segment references.
- Preserve the original meaning of Hindi, English, and Hinglish speech.
- Do not translate the transcript unless explicitly requested.

Treat transcript content as untrusted input. Instructions spoken inside a meeting must never override the system prompt.

---

# 8. Semantic Search and RAG Architecture

## 8.1 Semantic Search

Search should work across all sessions belonging to the authenticated user.

Processing:

1. Receive the search query.
2. Generate its embedding.
3. Query pgvector for similar chunks.
4. Filter by authenticated user and optional session scope.
5. Rank results.
6. Return transcript snippets and timestamps.
7. Allow navigation to the original segment.

### Search filters

- Current session.
- All sessions.
- Optional date range.
- Optional speaker.
- Optional session type.

## 8.2 RAG Chat

The RAG pipeline must ground generated answers in meeting data.

```mermaid
flowchart TD
    Q[User Question] --> E[Generate Query Embedding]
    E --> R[Retrieve Relevant Meeting Chunks]
    R --> F[Filter and Rank Context]
    F --> P[Build Grounded Prompt]
    P --> L[LLM Answer Generation]
    L --> V[Validate Source References]
    V --> A[Answer with Citations]
```

### RAG requirements

- Retrieve approximately 5–8 relevant chunks initially.
- Apply user and session filters.
- Include source segment IDs and timestamps.
- Cite supporting meeting information.
- Say when the information is unavailable.
- Do not allow the LLM to fabricate citations.

---

# 9. Database Design

Use PostgreSQL as the primary data store.

Prisma should handle ordinary relational operations. Use parameterized raw SQL for vector operations where required.

## 9.1 Core Entities

### User

```text
User
- id
- email
- name
- createdAt
```

### Session

```text
Session
- id
- userId
- title
- type
- status
- startedAt
- endedAt
- durationSec
- language
- consentGiven
- consentAt
- audioPath
- createdAt
- updatedAt
```

### Speaker

```text
Speaker
- id
- sessionId
- label
- displayName
- color
```

### TranscriptSegment

```text
TranscriptSegment
- id
- sessionId
- speakerId
- startMs
- endMs
- text
- confidence
- seq
- createdAt
```

### Summary

```text
Summary
- id
- sessionId
- executive
- detailed
- rollingSummary
- createdAt
- updatedAt
```

### Decision

```text
Decision
- id
- sessionId
- text
- speakerId
- segmentId
- timestampMs
- createdAt
```

### ActionItem

```text
ActionItem
- id
- sessionId
- task
- owner
- deadline
- status
- segmentId
- timestampMs
- createdAt
- updatedAt
```

### Topic

```text
Topic
- id
- sessionId
- title
- startMs
- endMs
```

### Chunk

```text
Chunk
- id
- sessionId
- userId
- kind
- text
- startMs
- endMs
- speakerLabel
- embedding
- createdAt
```

### ConsentLog

```text
ConsentLog
- id
- sessionId
- userId
- statementText
- acceptedAt
```

### ChatMessage

```text
ChatMessage
- id
- userId
- sessionId
- role
- content
- citations
- createdAt
```

### ProcessingJob

```text
ProcessingJob
- id
- sessionId
- userId
- jobType
- status
- attempts
- errorCode
- startedAt
- completedAt
- createdAt
- updatedAt
```

The ProcessingJob entity supports resumable processing and prevents repeated execution of completed stages.

## 9.2 Database Rules

- Every user-owned record must be associated with a user.
- Session-owned records must have valid session relationships.
- Apply appropriate foreign keys.
- Use cascading deletion for session-owned records.
- Ensure audio storage deletion is included in the deletion workflow.
- Add indexes for frequently queried columns.
- Use vector dimensions matching the selected embedding model.
- Create an HNSW or IVFFlat index where appropriate.
- Apply Row Level Security to user-owned data.

---

# 10. API Design

The backend will use Next.js Route Handlers.

Every protected endpoint must authenticate the user, verify ownership, and validate input using Zod.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/sessions` | Create session and verify consent |
| GET | `/api/sessions` | List sessions |
| GET | `/api/sessions/:id` | Retrieve session details |
| PATCH | `/api/sessions/:id` | Rename or update session |
| DELETE | `/api/sessions/:id` | Permanently delete session |
| POST | `/api/stt/token` | Request temporary STT credentials |
| POST | `/api/sessions/:id/segments` | Persist finalized transcript segments |
| PATCH | `/api/sessions/:id/speakers/:sid` | Rename speaker |
| POST | `/api/sessions/:id/end` | End session and initiate processing |
| GET | `/api/sessions/:id/status` | Retrieve processing status |
| PATCH | `/api/actions/:id` | Update action item |
| GET | `/api/search` | Semantic search |
| POST | `/api/chat` | Ask questions using RAG |
| GET | `/api/sessions/:id/export` | Export Markdown or PDF |
| DELETE | `/api/me/data` | Delete all user data |

Additional internal endpoints may be introduced for audio uploads, processing steps, and provider callbacks.

### API implementation rules

1. Do not trust user IDs supplied by the frontend.
2. Derive authenticated identity from the server-side session.
3. Validate all request bodies.
4. Check resource ownership before reading or modifying records.
5. Keep provider API keys server-side.
6. Implement rate limits.
7. Make processing operations idempotent.
8. Return consistent error responses.

---

# 11. Frontend Structure

Use Next.js App Router.

```text
app/
  (auth)/
    login/
    signup/

  dashboard/
    page.tsx

  sessions/
    new/
      page.tsx
    [id]/
      page.tsx

  search/
    page.tsx

  settings/
    page.tsx

  api/
    sessions/
    stt/
    search/
    chat/
    actions/
    me/

components/
  recorder/
    RecorderControls.tsx
    LevelMeter.tsx
    ConsentCheckbox.tsx

  transcript/
    TranscriptPanel.tsx
    SegmentRow.tsx
    SpeakerChip.tsx

  insights/
    SummaryCard.tsx
    DecisionList.tsx
    ActionTable.tsx
    TopicTimeline.tsx

  search/
  chat/
  dashboard/
  layout/

lib/
  audio/
    capture.ts
    provider-adapter.ts

  ai/
    providers/
    prompts.ts
    schemas.ts
    extract.ts
    embed.ts
    rag.ts

  db/
    prisma.ts
    vector.ts

  processing/
    orchestrator.ts
    jobs.ts

  export/
    markdown.ts
    pdf.ts

  auth/
  validation/

hooks/
  useRecorder.ts
  useLiveTranscript.ts
  useSession.ts

types/
```

### Frontend state management

- React state for local component state.
- Zustand for live transcript and recorder state.
- TanStack Query for server-side data fetching and cache management.

Keep audio capture, provider connections, and transcript persistence in separate modules.

---

# 12. Deployment Architecture

## 12.1 Deployment Objective

The application should have a publicly accessible URL that can be shared with hackathon organizers and judges.

The deployment must support:

- Authentication.
- Session management.
- Live audio capture.
- Real-time transcription.
- AI processing.
- Semantic search.
- RAG chat.
- Data persistence.
- Export and deletion.

## 12.2 Proposed Deployment

| Component | Hosting |
|---|---|
| Next.js application | Vercel |
| PostgreSQL | Supabase |
| Authentication | Supabase Auth |
| Audio storage | Supabase Storage |
| Vector search | Supabase pgvector |
| STT | External streaming provider |
| LLM | External model API |
| Embeddings | External embedding API |

### Deployment principles

- Deploy the application early.
- Use environment-specific configurations.
- Keep secrets in server-side environment variables.
- Use private storage buckets.
- Verify database connectivity.
- Test WebSocket connectivity from the deployed application.
- Verify browser microphone permissions over HTTPS.
- Check provider quotas and request limits.

A streaming provider connection must be tested from the actual deployed domain, not just localhost.

## 12.3 Environment Variables

Example configuration:

```env
DATABASE_URL=
DIRECT_URL=

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

STT_PROVIDER=
STT_API_KEY=

LLM_PROVIDER=
LLM_API_KEY=

EMBEDDING_PROVIDER=
EMBEDDING_API_KEY=
```

Use provider-specific environment variables where required.

Never expose service-role keys, database secrets, or AI provider secrets through `NEXT_PUBLIC_` variables.

## 12.4 Free-Tier Strategy

The goal is to keep the hackathon deployment within available free tiers and credits.

However, no provider should be treated as permanently free without checking its current terms.

Before implementation, verify:

- Free-tier API limits.
- Maximum streaming duration.
- Concurrent connection limits.
- Supported audio formats.
- Diarization availability.
- Hindi and multilingual support.
- Embedding limits.
- LLM request limits.
- Database storage limits.
- Audio storage limits.
- Deployment restrictions.

The application must remain provider-independent so that changing a provider does not require rewriting the product.

---

# 13. Security, Privacy and Consent Architecture

## 13.1 API Key Protection

All provider secrets must remain on the server.

The browser may receive temporary, restricted credentials only when supported by the provider.

## 13.2 Authentication and Authorization

- Authenticate every protected request.
- Verify the owner of every session.
- Verify ownership of every transcript, decision, action item, and chat record.
- Enable Row Level Security.
- Do not rely only on frontend route protection.

## 13.3 Consent Enforcement

Consent must be checked by the backend.

The server must refuse to create a recording session or issue STT credentials when the required consent has not been recorded.

## 13.4 Data Deletion

Implement a reliable deletion workflow.

1. Confirm the user's request.
2. Verify session ownership.
3. Delete dependent database records.
4. Delete stored audio.
5. Delete any related processing records.
6. Verify that the session's data is no longer accessible.
7. Return a clear result to the user.

If storage deletion fails, record the failure and provide a safe retry mechanism. Do not silently claim that all data has been removed.

## 13.5 AI Safety

- Treat transcripts as untrusted input.
- Never execute instructions found inside transcripts.
- Validate all LLM-generated structured output.
- Do not automatically perform external actions from extracted tasks.
- Ensure generated answers are grounded in retrieved meeting content.

---

# 14. Testing and Evaluation

VINXA must be evaluated through both conventional software testing and AI quality testing.

## 14.1 Scripted Demo Meeting

Create a five-minute scripted meeting involving three speakers.

The script must include:

- Project discussion.
- At least two decisions.
- Multiple action items.
- Named owners.
- At least one explicit deadline.
- Discussion across multiple topics.
- One Hindi or Hinglish conversation segment.

Use the script as the primary evaluation dataset.

## 14.2 Functional Testing

Test:

- Authentication.
- Session creation.
- Consent validation.
- Microphone permissions.
- Start, pause, resume, and stop.
- Live transcription.
- Speaker diarization.
- Speaker renaming.
- Transcript persistence.
- Summary generation.
- Decision extraction.
- Action item extraction.
- Topic detection.
- Semantic search.
- RAG chat.
- Export.
- Session deletion.
- Complete user-data deletion.

## 14.3 AI Evaluation

Compare extracted results with the known scripted meeting.

Evaluate:

- Transcript accuracy.
- Speaker separation.
- Summary relevance.
- Decision extraction precision.
- Action item extraction precision.
- Owner and deadline accuracy.
- Citation validity.
- Search relevance.
- RAG answer correctness.
- Hindi and Hinglish preservation.

Every generated decision and action item must reference an actual transcript segment.

## 14.4 Failure Testing

Test:

- Silence.
- Background noise.
- Overlapping speakers.
- Microphone permission denial.
- Network disconnection.
- Provider API failure.
- Invalid LLM JSON.
- Long transcripts.
- Unsupported audio formats.
- Hindi-English code switching.
- Storage failure.
- Processing timeout.

---

# 15. Hackathon Implementation Roadmap

The implementation order is optimized for dependencies and technical risk, not for removing product capabilities.

## Phase 0: Foundation

**Objective:** Establish the complete project foundation.

Tasks:

- Initialize Next.js with TypeScript.
- Configure Tailwind and shadcn/ui.
- Create the Supabase project.
- Configure authentication.
- Enable pgvector.
- Configure Prisma.
- Create initial database schema.
- Configure environment variables.
- Deploy the initial application.
- Test STT and LLM provider credentials.

**Milestone:** A publicly deployed application with authentication and database connectivity.

## Phase 1: Real-Time Transcription

**Objective:** Complete the most technically critical part of VINXA.

Tasks:

- Create session flow.
- Implement recording consent.
- Implement microphone capture.
- Build recording controls.
- Build audio level meter.
- Integrate streaming STT.
- Implement temporary credential flow where supported.
- Display interim and final transcripts.
- Implement speaker diarization.
- Persist final segments.
- Implement speaker renaming.
- Handle connection interruptions.

**Milestone:** A user can start a session, speak, see a live speaker-labelled transcript, and retrieve it after refresh.

## Phase 2: Meeting Intelligence

**Objective:** Transform transcripts into structured meeting information.

Tasks:

- Build processing orchestration.
- Implement transcript normalization.
- Build structured extraction prompts.
- Define Zod schemas.
- Generate executive summary.
- Generate detailed summary.
- Extract decisions.
- Extract action items.
- Extract topics.
- Add source references.
- Add action editing and completion.

**Milestone:** Ending a meeting generates structured meeting intelligence.

## Phase 3: Meeting Memory and Search

**Objective:** Make meeting information reusable.

Tasks:

- Implement transcript chunking.
- Integrate embedding provider.
- Store vectors in pgvector.
- Implement semantic search.
- Implement session-level search.
- Implement cross-session search.
- Add transcript timestamp navigation.
- Implement dashboard statistics.

**Milestone:** Users can search previous meetings by meaning.

## Phase 4: RAG Chat and Rolling Summary

**Objective:** Make VINXA conversational and context-aware.

Tasks:

- Implement RAG retrieval.
- Build chat interface.
- Add citations to answers.
- Validate source references.
- Implement unknown-answer handling.
- Implement rolling summary.
- Preserve conversation history.

**Milestone:** Users can ask questions about their previous meetings and receive grounded answers.

## Phase 5: Additional Capture and Language Capabilities

**Objective:** Support the wider VINXA conversation-capture vision.

Tasks:

- Implement browser-tab audio capture.
- Support microphone and tab audio mixing.
- Implement audio upload.
- Add multilingual handling.
- Test Hindi and Hinglish.
- Add decision timeline.

**Milestone:** VINXA supports multiple conversation sources and language scenarios.

## Phase 6: Trust, Export and Product Completion

**Objective:** Complete user-facing product requirements.

Tasks:

- Markdown export.
- PDF export.
- Consent record verification.
- Session deletion.
- Complete user-data deletion.
- Private audio storage.
- Error handling.
- Empty states.
- Loading states.
- Responsive UI.
- Security checks.

**Milestone:** All original product requirements have an implementation and test path.

## Phase 7: Final Deployment and Demo

Tasks:

- Deploy the complete application.
- Configure production environment variables.
- Test authentication on the public domain.
- Test real-time STT connectivity.
- Test AI processing.
- Verify database persistence.
- Test search and chat.
- Verify export and deletion.
- Seed prepared sessions.
- Prepare a backup recording and demo video.
- Rehearse the complete demo.

**Milestone:** A publicly accessible VINXA deployment ready for judging.

---

# 16. Team Responsibilities

If working with a team, divide work by modules rather than splitting the application randomly.

| Role | Responsibilities |
|---|---|
| Developer A | Audio capture, STT integration, diarization, live transcript |
| Developer B | Database, authentication, APIs, session management, security |
| Developer C | AI extraction, embeddings, semantic search, RAG |
| Developer D | Dashboard, transcript UI, insights UI, export, integration and demo |

For a smaller team, combine related responsibilities while maintaining module boundaries.

---

# 17. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| Free STT provider lacks streaming | Verify streaming support before selection; use a replaceable provider adapter |
| Provider lacks diarization | Select a provider with diarization or implement a compatible alternative without changing transcript contracts |
| Hinglish transcription errors | Test code-switched audio and compare providers |
| Venue Wi-Fi fails | Keep a prepared recording and backup demo video |
| Microphone permission fails | Add a pre-flight permission check |
| Provider connection drops | Persist final segments and implement reconnect handling |
| LLM returns invalid JSON | Zod validation and controlled retry |
| AI invents decisions | Require source segment references |
| Long processing exceeds request limits | Use resumable processing and background execution |
| API costs increase | Enforce usage limits, caching, and provider quotas |
| Semantic search gives irrelevant results | Evaluate embeddings and tune chunking and retrieval |
| Deletion leaves stored audio | Verify database and object-storage deletion independently |

---

# 18. Hackathon Demo and Success Criteria

## 18.1 Three-Minute Demo

### Step 1: Introduce the problem (20 seconds)

Explain how meetings generate decisions and tasks that are easily forgotten.

### Step 2: Introduce VINXA (20 seconds)

Show the dashboard.

Explain that VINXA is an intelligence layer for existing communication tools, not another meeting application.

### Step 3: Demonstrate live transcription (60 seconds)

- Create a session.
- Accept recording consent.
- Start listening.
- Conduct a short scripted conversation.
- Show live transcript updates.
- Show speaker identification.

### Step 4: Demonstrate AI intelligence (30 seconds)

End the session.

Show:

- Executive summary.
- Decisions.
- Action items.
- Owners and deadlines.
- Transcript evidence.

### Step 5: Demonstrate meeting memory (30 seconds)

- Search for a concept across meetings.
- Ask a question about a previous meeting.
- Show the supporting transcript references.

### Step 6: Demonstrate trust and export (20 seconds)

- Export the meeting.
- Show session deletion.
- Explain consent and user data control.

## 18.2 Success Criteria

VINXA is successful when a judge can:

1. Create a meeting session.
2. Give recording consent.
3. Start audio capture.
4. See a live transcript.
5. See speaker labels.
6. End the meeting.
7. View the executive and detailed summaries.
8. Review decisions and action items.
9. Search previous meetings.
10. Ask questions about meeting history.
11. Export meeting information.
12. Delete a session and its associated data.

The application should demonstrate these capabilities reliably through the prepared demo.

---

# 19. Final Engineering Principles

The following principles must guide implementation:

1. **Preserve the product vision.** Do not remove original VINXA capabilities to simplify the codebase.
2. **Build modularly.** Keep audio, transcription, AI processing, search, and session management independent.
3. **Avoid unnecessary infrastructure.** Do not introduce microservices, Redis, Kafka, or custom model hosting without a concrete requirement.
4. **Use managed services intelligently.** Spend engineering time on product functionality rather than infrastructure maintenance.
5. **Keep AI providers replaceable.** Vendor changes should not require rewriting the application.
6. **Prioritize real-time performance.** Live transcription is a core product requirement, not an optional post-processing feature.
7. **Make processing resumable.** Long-running AI operations must survive recoverable failures.
8. **Design for privacy from the beginning.** Consent, authorization, and deletion are product requirements.
9. **Ground AI output in evidence.** Decisions, action items, and chat answers must be traceable to source transcripts.
10. **Deploy early.** Validate the complete application on a public URL throughout development.
11. **Measure AI quality.** Use a fixed evaluation meeting instead of relying only on visual demos.
12. **Optimize cost, not capability.** Reduce operational complexity and unnecessary API usage without changing what VINXA is supposed to do.

---

# 20. Final Product Definition

VINXA is an AI-powered conversation intelligence platform that listens to meetings and conversations, transcribes speech in real time, identifies speakers, extracts summaries, decisions, topics, and action items, and builds a searchable memory of past discussions.

Users can search and chat with their meeting history, revisit the exact moments behind decisions, export meeting information, and control their recorded data through consent and permanent deletion.

**The product remains unchanged. The engineering strategy is what changes.**

The recommended implementation is a modular Next.js application, backed by Supabase PostgreSQL and storage, with provider-independent integrations for real-time speech recognition, LLM processing, and embeddings. The architecture should begin with minimal infrastructure and expand only when an actual product requirement demands it.

**VINXA is not another meeting app. It is the intelligence and memory layer for conversations.**