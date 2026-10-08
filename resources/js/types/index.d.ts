export type UserRole = 'admin' | 'staff';

export interface PermissionDefinition {
    key: string;
    label: string;
    group: string;
    description: string;
}

export interface User {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    phone?: string | null;
    department?: string | null;
    permissions?: string[] | null;
    avatar?: string | null;
    is_active?: boolean;
    email_verified_at?: string;
    deleted_at?: string | null;
    is_archived?: boolean;
    total_jobs?: number;
    active_jobs?: number;
    completed_jobs?: number;
    teams?: Team[];
}

export type JobPriority = 'low' | 'medium' | 'high' | 'urgent';
export type JobStatus = 'lead' | 'pending' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled';

export interface JobAttachment {
    id: number;
    job_ticket_id: number;
    job_note_id?: number | null;
    user_id: number;
    photo_index?: number | null;
    photo_number?: string | null;
    file_path: string;
    file_name: string;
    file_type: string;
    file_size?: number;
    caption?: string | null;
    url: string;
    created_at: string;
    user?: User;
    job_ticket?: JobTicket;
}

export interface JobNote {
    id: number;
    job_ticket_id: number;
    user_id: number;
    content: string;
    type: 'note' | 'status_change' | 'time_log';
    created_at: string;
    updated_at: string;
    user?: User;
    attachments?: JobAttachment[];
}

export interface WorkflowStage {
    id: number;
    name: string;
    slug: string;
    color: string;
    description?: string | null;
    sort_order: number;
    is_active: boolean;
    is_default: boolean;
    jobs_count?: number;
    created_at?: string;
    updated_at?: string;
}

export type TeamType = 'job_specific' | 'task_specific';

export interface Team {
    id: number;
    name: string;
    slug?: string;
    description?: string | null;
    type: TeamType;
    specialty?: string | null;
    leader_id?: number | null;
    job_ticket_id?: number | null;
    color?: string;
    is_active?: boolean;
    deleted_at?: string | null;
    is_archived?: boolean;
    created_at?: string;
    updated_at?: string;
    leader?: User | null;
    members?: User[];
    members_count?: number;
    job_ticket?: JobTicket | null;
    assigned_jobs?: JobTicket[];
    active_jobs?: number;
    total_jobs?: number;
}

export interface Client {
    id: number;
    name: string;
    company_name?: string | null;
    contact_person?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    notes?: string | null;
    is_active?: boolean;
    deleted_at?: string | null;
    is_archived?: boolean;
    created_at?: string;
    updated_at?: string;
    jobs?: JobTicket[];
    total_jobs?: number;
    active_jobs?: number;
    completed_jobs?: number;
}

export interface JobTicket {
    id: number;
    job_number: string;
    title: string;
    service_type?: string | null;
    description?: string | null;
    client_name: string;
    contact_person?: string | null;
    client_email?: string | null;
    client_phone?: string | null;
    location?: string | null;
    priority: JobPriority;
    status: JobStatus;
    current_stage_id?: number | null;
    assigned_to?: number | null;
    team_id?: number | null;
    client_id?: number | null;
    created_by: number;
    due_date?: string | null;
    estimated_hours: number | string;
    actual_hours: number | string;
    created_at: string;
    updated_at: string;
    deleted_at?: string | null;
    is_archived?: boolean;
    current_stage?: WorkflowStage | null;
    assigned_user?: User | null;
    team?: Team | null;
    client?: Client | null;
    creator?: User | null;
    notes?: JobNote[];
    attachments?: JobAttachment[];
    materials?: JobMaterial[];
    quotes?: JobQuote[];
    stage_emails?: JobStageEmail[];
}

export interface JobStageEmail {
    id: number;
    job_ticket_id: number;
    workflow_stage_id: number;
    sent_by?: number | null;
    recipient_email: string;
    recipient_name?: string | null;
    subject: string;
    body_content: string;
    sent_at: string;
    status: string;
    sender?: User | null;
    workflow_stage?: WorkflowStage | null;
    created_at?: string;
}

export type QuoteStatus = 'draft' | 'sent' | 'approved' | 'changes_requested' | 'rejected';

export interface JobQuoteItem {
    id: number;
    job_quote_id: number;
    description: string;
    quantity: number | string;
    unit: string;
    unit_price: number | string;
    total: number | string;
    sort_order?: number;
    created_at?: string;
    updated_at?: string;
}

export interface JobQuoteEmail {
    id: number;
    job_quote_id: number;
    sent_by?: number | null;
    recipient_email: string;
    recipient_name?: string | null;
    subject: string;
    body_content: string;
    sent_at: string;
    status: string;
    sender?: User | null;
    created_at?: string;
}

export interface JobQuote {
    id: number;
    job_ticket_id: number;
    quote_number: string;
    version: number;
    title?: string | null;
    status: QuoteStatus;
    subtotal: number | string;
    tax_rate: number | string;
    tax_amount: number | string;
    discount_amount: number | string;
    grand_total: number | string;
    notes?: string | null;
    valid_until?: string | null;
    public_token: string;
    public_url?: string;
    sent_at?: string | null;
    sent_by?: number | null;
    approved_at?: string | null;
    approved_by_name?: string | null;
    approved_by_email?: string | null;
    client_notes?: string | null;
    created_by?: number | null;
    created_at: string;
    updated_at: string;
    items?: JobQuoteItem[];
    emails?: JobQuoteEmail[];
    creator?: User | null;
    sender?: User | null;
    job_ticket?: JobTicket;
}

export type MaterialStatus = 'allocated' | 'in_stock' | 'ordered' | 'used';

export interface JobMaterial {
    id: number;
    job_ticket_id: number;
    created_by?: number | null;
    name: string;
    category?: string | null;
    quantity: number;
    unit: string;
    unit_cost?: number | null;
    total_cost?: number | null;
    supplier?: string | null;
    status: MaterialStatus;
    notes?: string | null;
    created_at: string;
    updated_at: string;
    creator?: User | null;
}

export interface PaginatedData<T> {
    data: T[];
    current_page: number;
    first_page_url: string;
    from: number | null;
    last_page: number;
    last_page_url: string;
    links: {
        url: string | null;
        label: string;
        active: boolean;
    }[];
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number | null;
    total: number;
}

export type NotificationType =
    | 'note_added'
    | 'photo_uploaded'
    | 'stage_changed'
    | 'status_changed'
    | 'quote_approved'
    | 'quote_changes_requested'
    | 'job_assigned'
    | 'job_created'
    | 'lead_converted'
    | 'general';

export interface AppNotification {
    id: number;
    user_id: number;
    job_ticket_id?: number | null;
    actor_id?: number | null;
    type: NotificationType | string;
    title: string;
    message: string;
    action_url: string;
    data?: Record<string, any> | null;
    read_at?: string | null;
    created_at: string;
    updated_at: string;
    job_ticket?: JobTicket | null;
    actor?: User | null;
}

export interface ChatChannel {
    id: number;
    name: string;
    slug: string;
    type: 'general' | 'team' | 'job';
    description?: string | null;
    team?: {
        id: number;
        name: string;
        color?: string;
    } | null;
    job_ticket?: {
        id: number;
        job_number: string;
        title: string;
    } | null;
    unread_count: number;
    is_muted: boolean;
    latest_message?: {
        id: number;
        message: string;
        sender_name?: string;
        created_at: string;
    } | null;
}

export interface ChatMessage {
    id: number;
    channel_id: number;
    message: string;
    attachment_url?: string | null;
    attachment_name?: string | null;
    attachment_type?: 'image' | 'document' | null;
    mentions?: number[] | null;
    created_at: string;
    updated_at?: string;
    user: {
        id: number;
        name: string;
        role: UserRole;
        avatar?: string | null;
        department?: string | null;
    };
}

export type PageProps<
    T extends Record<string, unknown> = Record<string, unknown>,
> = T & {
    auth: {
        user: User;
    };
    leadsCount?: number;
    unreadNotificationsCount?: number;
    unreadChatCount?: number;
    brandTheme?: {
        midnight: string;
        navy: string;
        blue: string;
        cream: string;
    };
    flash: {
        success?: string | null;
        error?: string | null;
        message?: string | null;
    };
};
