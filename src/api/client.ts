export interface DashboardSummary {
  total_investigations: number;
  pending_review_count: number;
  actions_executed_count: number;
  status_distribution: Record<string, number>;
  priority_distribution: Record<string, number>;
  recent_activity: any[];
  is_empty: boolean;
}

export interface InvestigationCase {
  id: string;
  trigger_type: string;
  trigger_source: string;
  trigger_reason: string;
  priority: string;
  status: string;
  transaction_id?: string;
  user_id_ref?: string;
  merchant_id_ref?: string;
  created_by: string;
  idempotency_key: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
  evidence_items?: any[];
  recommendations?: any[];
  decisions?: any[];
  action_requests?: any[];
}

export interface PaginatedCases {
  items: InvestigationCase[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface IntegrationItem {
  name: string;
  type: string;
  status: string;
  description: string;
}

export interface PersonaUser {
  id: string;
  identity_subject: string;
  display_name: string;
  email: string;
  role: string;
  avatar: string;
  badge: string;
  badge_color: string;
  description: string;
  demo_password?: string;
}

export interface AppNotificationItem {
  id: string;
  recipient_role?: string;
  recipient_user_id?: string;
  case_id?: string;
  title: string;
  message: string;
  sender_name?: string;
  sender_role?: string;
  sender_email?: string;
  target_user_id?: string;
  category: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationListResponse {
  items: AppNotificationItem[];
  unread_count: number;
  total: number;
}

export interface CompanyPolicy {
  id: string;
  document_key: string;
  title: string;
  version: string;
  category: string;
  action_impact: string;
  description: string;
  content: string;
  status: string;
  source_reference?: string;
  effective_from?: string;
  created_at?: string;
  updated_at?: string;
}

export interface FraudParameter {
  id: string;
  parameter_key: string;
  name: string;
  section: string;
  data_type: string;
  threshold_value: string;
  risk_weight: string;
  description: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SectionSummary {
  section: string;
  total_parameters: number;
  active_parameters: number;
}

export interface MicroserviceConnector {
  id: string;
  service_key: string;
  service_name: string;
  service_category: string;
  description: string;
  http_method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  base_url: string;
  endpoint_path: string;
  full_url?: string;
  auth_type: 'NONE' | 'BEARER_TOKEN' | 'API_KEY' | 'BASIC_AUTH' | 'CUSTOM_HEADER';
  auth_header_key?: string;
  token_preview?: string;
  auth_token?: string;
  auth_token_raw?: string;
  custom_headers?: Record<string, string>;
  sample_payload?: any;
  sample_response?: any;
  payload_schema?: string;
  timeout_ms: number;
  retry_count: number;
  is_mock_enabled: boolean;
  is_active: boolean;
  health_status: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'UNKNOWN';
  last_tested_at?: string;
  last_latency_ms?: number;
  last_status_code?: number;
  last_error_message?: string;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface ConnectorTestResult {
  success: boolean;
  execution_mode: 'MOCK_SIMULATION' | 'LIVE_NETWORK' | 'LIVE_DATABASE_SERVICE';
  target_url: string;
  http_method: string;
  status_code: number;
  latency_ms: number;
  headers_sent: Record<string, string>;
  payload_sent?: any;
  response_body?: any;
  error?: string;
  hint?: string;
  tested_at: string;
  health_status: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE';
}

export interface BatchIngestionJob {
  id: string;
  job_id: string;
  filename: string;
  source_type: 'MANUAL_UPLOAD' | 'AUTO_POLLER' | string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'EMPTY' | string;
  auto_investigate: boolean;
  total_rows: number;
  processed_rows: number;
  current: number;
  total: number;
  ingested_count: number;
  ingested: number;
  failed_count: number;
  progress_percent: number;
  percent: number;
  current_item_id?: string | null;
  message: string;
  status_message: string;
  error_message?: string | null;
  created_by_user_id?: string | null;
  created_by_name?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  triggered_cases?: any[];
  errors?: Array<{ row_number: number; user_id?: string; email?: string; error: string }>;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  try {
    const token = localStorage.getItem('fraudops_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const rawUser = localStorage.getItem('fraudops_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) {
        headers['X-User-Id'] = parsed.id;
      }
    }
  } catch {
    // ignore storage errors
  }
  return headers;
}

export const apiClient = {
  async getHealth() {
    const res = await fetch(`${API_BASE}/health/ready`);
    return res.json();
  },

  // -------------------------------------------------------------
  // Authentication & Persona endpoints
  // -------------------------------------------------------------
  async getPersonas(): Promise<PersonaUser[]> {
    const res = await fetch(`${API_BASE}/auth/personas`);
    if (!res.ok) throw new Error('Failed to load personas from database');
    return res.json();
  },

  async login(credentials: { email: string; password: string }): Promise<{
    status: string;
    message: string;
    user: PersonaUser;
    token: string;
  }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Authentication failed');
    }
    return res.json();
  },

  // -------------------------------------------------------------
  // Dashboard & Investigation endpoints
  // -------------------------------------------------------------
  async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await fetch(`${API_BASE}/dashboard/summary`);
    if (!res.ok) throw new Error('Failed to fetch dashboard summary');
    return res.json();
  },

  async getInvestigations(params: {
    status?: string;
    priority?: string;
    search?: string;
    page?: number;
    page_size?: number;
  } = {}): Promise<PaginatedCases> {
    const query = new URLSearchParams();
    if (params.status && params.status !== 'ALL') query.set('status', params.status);
    if (params.priority && params.priority !== 'ALL') query.set('priority', params.priority);
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', params.page.toString());
    if (params.page_size) query.set('page_size', params.page_size.toString());

    const res = await fetch(`${API_BASE}/investigations?${query.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch investigations');
    return res.json();
  },

  async getInvestigationDetails(caseId: string): Promise<InvestigationCase> {
    const res = await fetch(`${API_BASE}/investigations/${caseId}`);
    if (!res.ok) throw new Error(`Case ${caseId} not found`);
    return res.json();
  },

  async submitDecision(caseId: string, decisionData: {
    decision: string;
    reason: string;
    reviewer_id: string;
    policy_reference?: string;
  }) {
    const res = await fetch(`${API_BASE}/investigations/${caseId}/decisions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(decisionData),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to submit decision');
    }
    return res.json();
  },

  async uploadCaseEvidence(caseId: string, formData: FormData): Promise<{
    message: string;
    case_id: string;
    evidence: any;
  }> {
    const res = await fetch(`${API_BASE}/investigations/${caseId}/evidence-upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to upload evidence file');
    }
    return res.json();
  },

  async triggerInvestigation(payload: {
    trigger_type: string;
    trigger_source: string;
    trigger_reason: string;
    priority: string;
    idempotency_key: string;
    transaction_id?: string;
    user_id?: string;
    merchant_id?: string;
  }) {
    const res = await fetch(`${API_BASE}/investigations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok && res.status !== 409) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to dispatch trigger');
    }
    return res.json();
  },

  async getActionDetails(actionId: string) {
    const res = await fetch(`${API_BASE}/actions/${actionId}/details`);
    if (!res.ok) throw new Error(`Failed to fetch action details for ${actionId}`);
    return res.json();
  },

  async getActions() {
    const res = await fetch(`${API_BASE}/actions`);
    if (!res.ok) throw new Error('Failed to fetch action history');
    return res.json();
  },

  async getAuditEvents(caseId?: string) {
    const url = caseId ? `${API_BASE}/audit?case_id=${caseId}` : `${API_BASE}/audit`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch audit events');
    return res.json();
  },

  async getIntegrationsStatus(): Promise<{ integrations: IntegrationItem[] }> {
    const res = await fetch(`${API_BASE}/integrations/status`);
    if (!res.ok) throw new Error('Failed to fetch integration statuses');
    return res.json();
  },

  // -------------------------------------------------------------
  // Admin Policies CRUD
  // -------------------------------------------------------------
  async getPolicies(params: { category?: string; status?: string } = {}): Promise<CompanyPolicy[]> {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'ALL') query.set('category', params.category);
    if (params.status && params.status !== 'ALL') query.set('status', params.status);

    const res = await fetch(`${API_BASE}/admin/policies?${query.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch policies');
    return res.json();
  },

  async createPolicy(policy: Partial<CompanyPolicy>): Promise<CompanyPolicy> {
    const res = await fetch(`${API_BASE}/admin/policies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(policy),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to create policy');
    }
    return res.json();
  },

  async updatePolicy(id: string, policy: Partial<CompanyPolicy>): Promise<CompanyPolicy> {
    const res = await fetch(`${API_BASE}/admin/policies/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(policy),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update policy');
    }
    return res.json();
  },

  async deletePolicy(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/admin/policies/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to delete policy');
    }
  },

  // -------------------------------------------------------------
  // Admin Parameters CRUD
  // -------------------------------------------------------------
  async getParameters(params: { section?: string; is_active?: boolean } = {}): Promise<FraudParameter[]> {
    const query = new URLSearchParams();
    if (params.section && params.section !== 'ALL') query.set('section', params.section);
    if (params.is_active !== undefined) query.set('is_active', params.is_active.toString());

    const res = await fetch(`${API_BASE}/admin/parameters?${query.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch fraud parameters');
    return res.json();
  },

  async createParameter(param: Partial<FraudParameter>): Promise<FraudParameter> {
    const res = await fetch(`${API_BASE}/admin/parameters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(param),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to create parameter');
    }
    return res.json();
  },

  async updateParameter(id: string, param: Partial<FraudParameter>): Promise<FraudParameter> {
    const res = await fetch(`${API_BASE}/admin/parameters/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(param),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update parameter');
    }
    return res.json();
  },

  async deleteParameter(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/admin/parameters/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to delete parameter');
    }
  },

  async getParameterSections(): Promise<SectionSummary[]> {
    const res = await fetch(`${API_BASE}/admin/sections`);
    if (!res.ok) throw new Error('Failed to fetch sections summary');
    return res.json();
  },

  // -------------------------------------------------------------
  // Batch Excel/CSV Ingestion & Auto-Trigger
  // -------------------------------------------------------------
  async uploadBatchFile(formData: FormData): Promise<{
    status: string;
    message: string;
    total_rows: number;
    ingested: number;
    triggered_cases: any[];
  }> {
    const res = await fetch(`${API_BASE}/ingest/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to ingest batch file');
    }
    return res.json();
  },

  async uploadBatchFileStream(
    formData: FormData,
    onProgress?: (data: any) => void
  ): Promise<{
    status: string;
    message: string;
    total_rows: number;
    ingested: number;
    triggered_cases: any[];
  }> {
    const res = await fetch(`${API_BASE}/ingest/upload-stream`, {
      method: 'POST',
      body: formData,
      headers: {
        Accept: 'text/event-stream',
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to ingest batch file');
    }

    const result = await readSseStream<{
      status: string;
      message: string;
      total_rows: number;
      ingested: number;
      triggered_cases: any[];
    }>(res, onProgress);

    return result || {
      status: 'SUCCESS',
      message: 'Batch ingestion completed.',
      total_rows: 0,
      ingested: 0,
      triggered_cases: [],
    };
  },

  async getIngestStatus(): Promise<{
    auto_trigger_enabled: boolean;
    poll_interval_seconds: number;
    watch_directory: string;
    is_running: boolean;
    last_polled_at: string | null;
    total_auto_ingested: number;
  }> {
    const res = await fetch(`${API_BASE}/ingest/status`);
    if (!res.ok) throw new Error('Failed to fetch ingest poller status');
    return res.json();
  },

  getSampleTemplateUrl(): string {
    return `${API_BASE}/ingest/template`;
  },

  async startBatchJob(formData: FormData): Promise<BatchIngestionJob> {
    const res = await fetch(`${API_BASE}/ingest/jobs`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to start batch ingestion job');
    }
    return res.json();
  },

  async getBatchJobs(params: {
    source_type?: string;
    scope?: 'mine' | 'all';
    limit?: number;
  } = {}): Promise<{ items: BatchIngestionJob[]; scope: string; source_type: string }> {
    const query = new URLSearchParams();
    if (params.source_type) query.set('source_type', params.source_type);
    if (params.scope) query.set('scope', params.scope);
    if (params.limit) query.set('limit', String(params.limit));

    const res = await fetch(`${API_BASE}/ingest/jobs?${query.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch batch ingestion jobs');
    }
    return res.json();
  },

  async getBatchJobDetails(jobId: string): Promise<BatchIngestionJob> {
    const res = await fetch(`${API_BASE}/ingest/jobs/${encodeURIComponent(jobId)}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch batch ingestion job details');
    }
    return res.json();
  },

  async getActiveOrLatestBatchJob(params: {
    source_type?: string;
    scope?: 'mine' | 'all';
  } = {}): Promise<{ job: BatchIngestionJob | null }> {
    const query = new URLSearchParams();
    if (params.source_type) query.set('source_type', params.source_type);
    if (params.scope) query.set('scope', params.scope);

    const res = await fetch(`${API_BASE}/ingest/jobs/active?${query.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch active batch job');
    }
    return res.json();
  },

  // -------------------------------------------------------------
  // Knowledge Base & Private Document RAG
  // -------------------------------------------------------------
  async uploadKnowledgeDocument(formData: FormData): Promise<{
    status: string;
    document_key: string;
    title: string;
    category: string;
    total_characters: number;
    chunks_indexed: number;
    filename: string;
    message: string;
  }> {
    const res = await fetch(`${API_BASE}/admin/knowledge/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to upload and index document');
    }
    return res.json();
  },

  async uploadKnowledgeDocumentStream(
    formData: FormData,
    onProgress?: (data: any) => void
  ): Promise<{
    status: string;
    document_key: string;
    title: string;
    category: string;
    total_characters: number;
    chunks_indexed: number;
    filename: string;
    message: string;
  }> {
    const res = await fetch(`${API_BASE}/admin/knowledge/upload-stream`, {
      method: 'POST',
      body: formData,
      headers: {
        Accept: 'text/event-stream',
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to upload and index document');
    }

    const result = await readSseStream<{
      status: string;
      document_key: string;
      title: string;
      category: string;
      total_characters: number;
      chunks_indexed: number;
      filename: string;
      message: string;
    }>(res, onProgress);

    return result || {
      status: 'SUCCESS',
      document_key: '',
      title: '',
      category: 'GENERAL',
      total_characters: 0,
      chunks_indexed: 0,
      filename: '',
      message: 'Document upload and indexing completed.',
    };
  },

  async reindexKnowledge(): Promise<{
    status: string;
    policies_reindexed: number;
    total_chunks: number;
    message: string;
  }> {
    const res = await fetch(`${API_BASE}/admin/knowledge/reindex`, {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to re-index knowledge base');
    }
    return res.json();
  },

  async getKnowledgeStatus(): Promise<{
    status: string;
    collection_name?: string;
    indexed_vectors_count: number;
  }> {
    const res = await fetch(`${API_BASE}/admin/knowledge/status`);
    if (!res.ok) throw new Error('Failed to fetch knowledge base status');
    return res.json();
  },

  // --- Customer Evidence Portal Endpoints ---
  async requestEvidenceFromCustomer(caseId: string, payload: {
    reviewer_id?: string;
    reason: string;
    requested_documents?: Array<{ key: string; label: string }>;
    expiry_hours?: number;
  }): Promise<{
    message: string;
    request_id: string;
    case_id: string;
    token: string;
    portal_url: string;
    recipient_email: string;
    expires_at: string;
    case_status: string;
  }> {
    const res = await fetch(`${API_BASE}/portal/request-evidence/${caseId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to dispatch evidence request');
    }
    return res.json();
  },

  async getCaseEvidenceRequests(caseId: string): Promise<{
    case_id: string;
    items: any[];
  }> {
    const res = await fetch(`${API_BASE}/portal/requests-for-case/${caseId}`);
    if (!res.ok) throw new Error('Failed to fetch case evidence requests');
    return res.json();
  },

  async getPublicEvidenceRequest(token: string): Promise<{
    valid: boolean;
    case_reference: string;
    customer: {
      masked_name: string;
      masked_email: string;
      masked_phone: string;
    };
    transaction_context: {
      transaction_id_masked: string;
      amount: number;
      currency: string;
      transaction_date: string;
      payment_method: string;
    };
    request_reason: string;
    requested_documents: Array<{ key: string; label: string }>;
    expires_at: string;
    requires_otp: boolean;
    status: string;
  }> {
    const res = await fetch(`${API_BASE}/portal/evidence-request?token=${encodeURIComponent(token)}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to retrieve evidence request context');
    }
    return res.json();
  },

  async sendPortalOtp(token: string): Promise<{
    success: boolean;
    message: string;
    expires_in_seconds: number;
    demo_hint?: string;
  }> {
    const res = await fetch(`${API_BASE}/portal/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to dispatch OTP verification code');
    }
    return res.json();
  },

  async verifyPortalOtp(token: string, otp: string): Promise<{
    verified: boolean;
    session_token: string;
    expires_in_seconds: number;
    message: string;
  }> {
    const res = await fetch(`${API_BASE}/portal/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, otp }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to verify code');
    }
    return res.json();
  },

    async validateDocumentRelevance(formData: FormData): Promise<{
    is_relevant: boolean;
    confidence: number;
    detected_type: string;
    reason: string;
  }> {
    const res = await fetch(`${API_BASE}/portal/validate-document`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.reason || err.message || 'Document validation check failed');
    }
    return res.json();
  },

  async submitPortalEvidence(formData: FormData): Promise<{
    success: boolean;
    submission_reference: string;
    message: string;
    case_id: string;
    case_status: string;
    items_submitted_count: number;
    submitted_at: string;
  }> {
    const res = await fetch(`${API_BASE}/portal/submit-evidence`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to submit evidence');
    }
    return res.json();
  },

  // --- Notifications & Escalation Desk Endpoints ---
  async getNotifications(role?: string, userId?: string): Promise<NotificationListResponse> {
    const params = new URLSearchParams();
    if (role) params.set('role', role);
    if (userId) params.set('user_id', userId);
    const res = await fetch(`${API_BASE}/notifications?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch notifications');
    return res.json();
  },

  async markNotificationRead(id: string): Promise<void> {
    await fetch(`${API_BASE}/notifications/${id}/read`, { method: 'POST' });
  },

  async markAllNotificationsRead(role?: string, userId?: string): Promise<void> {
    await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, user_id: userId }),
    });
  },

  async getEscalationStats(): Promise<{
    total_escalated: number;
    critical_escalations: number;
    high_escalations: number;
    active_cases: any[];
  }> {
    const res = await fetch(`${API_BASE}/notifications/escalations/stats`);
    if (!res.ok) throw new Error('Failed to fetch escalation stats');
    return res.json();
  },

  // -------------------------------------------------------------
  // Dynamic Microservice Connectors & API Registry
  // -------------------------------------------------------------
  async getConnectors(category?: string, search?: string, isActive?: boolean): Promise<MicroserviceConnector[]> {
    const params = new URLSearchParams();
    if (category && category !== 'ALL') params.set('category', category);
    if (search) params.set('search', search);
    if (isActive !== undefined) params.set('is_active', String(isActive));
    const res = await fetch(`${API_BASE}/admin/connectors?${params.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch microservice connectors');
    }
    return res.json();
  },

  async getConnector(id: string): Promise<MicroserviceConnector> {
    const res = await fetch(`${API_BASE}/admin/connectors/${id}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch connector details');
    }
    return res.json();
  },

  async createConnector(data: Partial<MicroserviceConnector>): Promise<MicroserviceConnector> {
    const res = await fetch(`${API_BASE}/admin/connectors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to register microservice connector');
    }
    return res.json();
  },

  async updateConnector(id: string, data: Partial<MicroserviceConnector>): Promise<MicroserviceConnector> {
    const res = await fetch(`${API_BASE}/admin/connectors/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update connector configuration');
    }
    return res.json();
  },

  async deleteConnector(id: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/admin/connectors/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to delete connector');
    }
    return res.json();
  },

  async toggleMockConnector(id: string): Promise<{ id: string; service_key: string; is_mock_enabled: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/admin/connectors/${id}/toggle-mock`, {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to toggle mock mode');
    }
    return res.json();
  },

  async toggleActiveConnector(id: string, isActive?: boolean): Promise<{ id: string; service_key: string; is_active: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/admin/connectors/${id}/toggle-active`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isActive !== undefined ? { is_active: isActive } : {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to toggle active state');
    }
    return res.json();
  },

  async testConnector(id: string, customPayload?: any, testParams?: Record<string, string>): Promise<ConnectorTestResult> {
    const res = await fetch(`${API_BASE}/admin/connectors/${id}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ custom_payload: customPayload, test_params: testParams }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to execute probe on connector');
    }
    return res.json();
  }
};

/**
 * Reads Server-Sent Events (SSE) stream from a response and fires onProgress callbacks.
 */
async function readSseStream<T>(
  response: Response,
  onProgress?: (data: any) => void
): Promise<T | null> {
  const reader = response.body?.getReader();
  if (!reader) {
    return response.json();
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: any = null;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('data: ')) {
          try {
            const payload = JSON.parse(trimmed.slice(6));
            if (onProgress) {
              onProgress(payload);
            }
            if (payload.event === 'complete') {
              finalResult = payload;
            }
          } catch (e) {
            console.warn('Could not parse SSE line:', trimmed, e);
          }
        }
      }
    }

    if (buffer.trim().startsWith('data: ')) {
      try {
        const payload = JSON.parse(buffer.trim().slice(6));
        if (onProgress) onProgress(payload);
        if (payload.event === 'complete') finalResult = payload;
      } catch (e) {
        // ignore
      }
    }
  } catch (streamErr) {
    console.error('Error reading SSE stream:', streamErr);
  }

  return finalResult;
}

