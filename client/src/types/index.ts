
export type ProjectStatus = 'open' | 'paused' | 'closed'

export type ApplicationStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'withdrawn'

export type ReviewDecision = 'accepted' | 'rejected'

export interface User {
  user_id: number
  first_name: string
  last_name: string
  university: string | null
  specialization: string | null
}

export interface Project {
  project_id: number
  project_code: string
  title: string
  description: string | null
  status: ProjectStatus
  deadline: string | null
  owner_id: number
  owner_name: string
  available_seats?: number | string
}

export interface Role {
  role_id: number
  role_name: string
  description: string | null
}

export interface Tag {
  tag_id: number
  tag_name: string
}

export interface ProjectRole {
  project_role_id: number
  role_id: number
  role_name: string
  seats_total: number
  seats_filled: number
  available_seats: number
  requirements: string | null
}

export interface ProjectDetails {
  project: Project
  roles: ProjectRole[]
  tags: Tag[]
}

export interface Application {
  application_id: number
  project_role_id: number
  applicant_id: number
  message: string | null
  status: ApplicationStatus
  created_at: string
  reviewed_at: string | null
  reviewed_by: number | null
  project_id: number
  project_code: string
  project_title: string
  role_name: string
}

export interface CaptainApplication extends Application {
  first_name: string
  last_name: string
  university: string | null
  specialization: string | null
  project_status: ProjectStatus
  seats_total: number
  seats_filled: number
  available_seats: number
}

export interface ProjectFilters {
  search?: string
  status?: ProjectStatus | ''
  role?: string
  tag?: string
}

export interface CreateApplicationData {
  project_role_id: number
  applicant_id: number
  message?: string
}

export interface CreatedApplication {
  application_id: number
  project_role_id: number
  applicant_id: number
  project_title: string
  role_name: string
  status: 'pending'
}

export interface ReviewedApplication {
  application_id: number
  applicant_id: number
  project_id: number
  project_title: string
  status: ReviewDecision
  reviewed_by: number
}

export interface DatabaseStats {
  users: number
  projects: number
  project_roles: number
  applications: number
  memberships: number
  roles: number
}

export interface ApiResponse<T> {
  status: 'ok' | 'error'
  data: T
  message?: string
  count?: number
}
