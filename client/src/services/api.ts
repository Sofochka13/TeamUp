
import type {
  ApiResponse,
  User,
  Project,
  Role,
  Tag,
  ProjectDetails,
  Application,
  CaptainApplication,
  ProjectFilters,
  CreateApplicationData,
  CreatedApplication,
  ReviewedApplication,
  ReviewDecision,
  DatabaseStats,
} from '../types'

const API_URL = 'http://localhost:3001/api'

async function request<T>(
  endpoint: string,
  options?: RequestInit,
): Promise<ApiResponse<T>> {
  let response: Response

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })
  } catch {
    throw new Error(
      'Не удалось подключиться к серверу. Проверьте его запуск.',
    )
  }

  let result: ApiResponse<T>

  try {
    result = await response.json()
  } catch {
    throw new Error('Сервер вернул некорректный ответ')
  }

  if (!response.ok || result.status === 'error') {
    throw new Error(
      result.message || 'Ошибка выполнения запроса',
    )
  }

  return result
}

// Получение пользователей
export async function getUsers(): Promise<User[]> {
  const result = await request<User[]>('/applications/users')
  return result.data
}

// Получение проектов и фильтрация
export async function getProjects(
  filters: ProjectFilters = {},
): Promise<Project[]> {
  const params = new URLSearchParams()

  if (filters.search?.trim()) {
    params.set('search', filters.search.trim())
  }

  if (filters.status) {
    params.set('status', filters.status)
  }

  if (filters.role) {
    params.set('role', filters.role)
  }

  if (filters.tag) {
    params.set('tag', filters.tag)
  }

  const query = params.toString()

  const result = await request<Project[]>(
    `/projects${query ? `?${query}` : ''}`,
  )

  return result.data
}

// Получение списка ролей
export async function getRoles(): Promise<Role[]> {
  const result = await request<Role[]>('/projects/roles')
  return result.data
}

// Получение списка тегов
export async function getTags(): Promise<Tag[]> {
  const result = await request<Tag[]>('/projects/tags')
  return result.data
}

// Подробная информация о проекте
export async function getProjectDetails(
  projectId: number,
): Promise<ProjectDetails> {
  const result = await request<ProjectDetails>(
    `/projects/${projectId}`,
  )

  return result.data
}

// Отправка заявки
export async function createApplication(
  data: CreateApplicationData,
): Promise<ApiResponse<CreatedApplication>> {
  return request<CreatedApplication>('/applications', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// Получение заявок пользователя
export async function getUserApplications(
  userId: number,
): Promise<Application[]> {
  const result = await request<Application[]>(
    `/applications/user/${userId}`,
  )

  return result.data
}

// Получение входящих заявок капитана
export async function getCaptainApplications(
  captainId: number,
): Promise<CaptainApplication[]> {
  const result = await request<CaptainApplication[]>(
    `/applications/captain/${captainId}`,
  )

  return result.data
}

// Принятие или отклонение заявки
export async function reviewApplication(
  applicationId: number,
  captainId: number,
  decision: ReviewDecision,
): Promise<ApiResponse<ReviewedApplication>> {
  return request<ReviewedApplication>(
    `/applications/${applicationId}/review`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        captain_id: captainId,
        decision,
      }),
    },
  )
}

// Получение статистики базы данных
export async function getDatabaseStats(): Promise<DatabaseStats> {
  const result = await request<DatabaseStats[]>('/db/stats')
  return result.data[0]
}
