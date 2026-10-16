export const proposedAICourses = [
  {
    "id": "ai-productivity",
    "title": "AI Productivity",
    "category": "Proposed AI Programmes",
    "duration": "2 months · 48 training hrs",
    "hours": 48,
    "weeks": 8,
    "summary": "Use AI to create checked emails, summaries and simple reports without programming. Proposed programme; academic approval and batch confirmation pending.",
    "topics": [
      "AI strengths and errors",
      "Prompt improvement",
      "Checked workplace documents",
      "Source-grounded summaries",
      "Spreadsheet verification",
      "Privacy and untrusted instructions",
      "Reusable review workflow",
      "Productivity portfolio"
    ]
  },
  {
    "id": "ai-workflow-automation",
    "title": "AI Workflow Automation for Business",
    "category": "Proposed AI Programmes",
    "duration": "2 months · 48 training hrs",
    "hours": 48,
    "weeks": 8,
    "summary": "Build a supervised business workflow with validated data, duplicate protection and failure recovery. Proposed programme; academic approval and batch confirmation pending.",
    "topics": [
      "Process mapping and suitability",
      "Structured input validation",
      "Triggers and field mapping",
      "Bounded AI extraction",
      "Human approval queues",
      "Retries and duplicate protection",
      "Permissions logs and budget limits",
      "Workflow failure demonstration"
    ]
  },
  {
    "id": "ai-for-teachers",
    "title": "AI for Teachers and Trainers",
    "category": "Proposed AI Programmes",
    "duration": "2 months · 40 training hrs",
    "hours": 40,
    "weeks": 8,
    "summary": "Prepare and defend checked teaching materials, differentiated practice and assessment items. Proposed programme; academic approval and batch confirmation pending.",
    "topics": [
      "Teacher agency and AI limits",
      "Learning objectives and alignment",
      "Checking explanations and examples",
      "Differentiated practice",
      "Bilingual subject adaptation",
      "Assessment items and answer verification",
      "Accessible materials and privacy",
      "Observed teaching portfolio"
    ]
  },
  {
    "id": "ai-content-design",
    "title": "AI-Assisted Content and Design",
    "category": "Proposed AI Programmes",
    "duration": "2 months · 48 training hrs",
    "hours": 48,
    "weeks": 8,
    "summary": "Produce an edited campaign portfolio with consistent design, checked claims and provenance records. Proposed programme; academic approval and batch confirmation pending.",
    "topics": [
      "Audience brief and hierarchy",
      "Image generation and iteration",
      "Editing and layout",
      "Campaign consistency",
      "Visual storyboards",
      "Factual and brand checks",
      "Provenance consent and accessibility",
      "Portfolio and live revision"
    ]
  },
  {
    "id": "ai-business-data-analysis",
    "title": "AI-Assisted Business Data Analysis",
    "category": "Proposed AI Programmes",
    "duration": "2 months · 64 training hrs",
    "hours": 64,
    "weeks": 8,
    "summary": "Deliver reproducible analysis with independently checked formulas, SQL and evidence-linked conclusions. Proposed programme; academic approval and batch confirmation pending.",
    "topics": [
      "Decision and KPI framing",
      "Data dictionary and quality",
      "AI-drafted spreadsheet formulas",
      "SQL generation and result checks",
      "Reproducible transformations",
      "Misleading analysis and causality",
      "Report verification and disclosure",
      "Analysis capstone"
    ]
  },
  {
    "id": "rag-quality-evaluation",
    "title": "RAG Quality and Evaluation",
    "category": "Proposed AI Programmes",
    "duration": "2 months · 64 training hrs",
    "hours": 64,
    "weeks": 8,
    "summary": "Compare retrieval configurations using held-out answers, evidence checks and measured cost and latency. Proposed programme; academic approval and batch confirmation pending.",
    "topics": [
      "Data provenance and access",
      "Chunking baselines",
      "Retrieval and reranking comparisons",
      "Reference answers and evidence",
      "Abstention and hard cases",
      "Held-out regression evaluation",
      "Cost latency and failure analysis",
      "Evaluation capstone defence"
    ]
  },
  {
    "id": "ai-security-reliability",
    "title": "AI Application Security and Reliability",
    "category": "Proposed AI Programmes",
    "duration": "2 months · 64 training hrs",
    "hours": 64,
    "weeks": 8,
    "summary": "Test and improve an AI application’s permissions, output checks, operational limits and recovery. Proposed programme; academic approval and batch confirmation pending.",
    "topics": [
      "Threat modelling and scope",
      "Direct and indirect injection",
      "Output schema validation",
      "Retrieval access isolation",
      "Tool permissions and approval",
      "Bounded retries and resource limits",
      "Regression and operational recovery",
      "Security capstone"
    ]
  }
] as const;
export const proposedAIIds: readonly string[] = proposedAICourses.map(c => c.id);
