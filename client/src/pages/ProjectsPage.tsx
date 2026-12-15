import { useEffect, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  FolderOpen,
  Users,
  CalendarDays,
  ArrowRight,
  Code2,
  X,
  UserRound,
} from 'lucide-react';

import { createApplication } from '../services/api';

interface Project {
  project_id: number;
  project_code: string;
  title: string;
  description: string;
  status: string;
  deadline: string | null;
  owner_id: number;
  owner_name: string;
  available_seats: number;
}

interface Role {
  role_id: number;
  role_name: string;
}

interface Tag {
  tag_id: number;
  tag_name: string;
}

interface ProjectRole extends Role {
  project_role_id: number;
  seats_total: number;
  seats_filled: number;
  available_seats: number;
  requirements: string | null;
}

interface ProjectDetails {
  project: Project;
  roles: ProjectRole[];
  tags: Tag[];
}

const API = 'http://localhost:3001/api';

const statusNames: Record<string, string> = {
  open: 'Открыт',
  paused: 'Приостановлен',
  closed: 'Закрыт',
};

function formatDate(value: string | null) {
  if (!value) return 'Не указан';

  return new Date(value).toLocaleDateString('ru-RU');
}

async function getData<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`);
  const result = await response.json();

  if (!response.ok || result.status !== 'ok') {
    throw new Error(
      result.message || 'Ошибка получения данных'
    );
  }

  return result.data;
}

export default function ProjectsPage(
  { userId }: { userId: number }
) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [tag, setTag] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [details, setDetails] =
    useState<ProjectDetails | null>(null);

  const [detailsLoading, setDetailsLoading] =
    useState(false);

  const [selectedRole, setSelectedRole] = useState<ProjectRole | null>(null);
  const [applicationMessage, setApplicationMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [applicationError, setApplicationError] = useState('');
  const [applicationSuccess, setApplicationSuccess] = useState('');
  const [submittedRoles, setSubmittedRoles] = useState<number[]>([]);

  useEffect(() => {
    Promise.all([
      getData<Role[]>('/projects/roles'),
      getData<Tag[]>('/projects/tags'),
    ])
      .then(([rolesData, tagsData]) => {
        setRoles(rolesData);
        setTags(tagsData);
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams();

        if (search.trim()) {
          params.set('search', search.trim());
        }

        if (status) params.set('status', status);
        if (role) params.set('role', role);
        if (tag) params.set('tag', tag);

        const data = await getData<Project[]>(
          `/projects?${params.toString()}`
        );

        if (!cancelled) {
          setProjects(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Не удалось загрузить проекты'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, status, role, tag]);

  function resetFilters() {
    setSearch('');
    setStatus('');
    setRole('');
    setTag('');
  }

  async function openProject(id: number) {
    setDetailsLoading(true);
    setError('');
    setSelectedRole(null);
    setApplicationMessage('');
    setApplicationError('');
    setApplicationSuccess('');

    try {
      const data = await getData<ProjectDetails>(
        `/projects/${id}`
      );

      setDetails(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось открыть проект'
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  function selectApplicationRole(item: ProjectRole) {
    setSelectedRole(item);
    setApplicationMessage('');
    setApplicationError('');
    setApplicationSuccess('');
  }

  async function submitApplication() {
    if (!selectedRole || submitting) return;
    setSubmitting(true);
    setApplicationError('');
    setApplicationSuccess('');
    try {
      const result = await createApplication({
        project_role_id: selectedRole.project_role_id,
        applicant_id: userId,
        message: applicationMessage.trim(),
      });
      setSubmittedRoles(previous => [...previous, selectedRole.project_role_id]);
      setApplicationSuccess(result.message || 'Заявка успешно отправлена');
      setSelectedRole(null);
      setApplicationMessage('');
    } catch (err) {
      setApplicationError(err instanceof Error ? err.message : 'Не удалось отправить заявку');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="welcome-banner">
        <h1>Найди свою команду</h1>

        <p>
          Открывай интересные студенческие проекты,
          находи единомышленников, развивай
          профессиональные навыки и создавай
          что-то новое вместе.
        </p>
      </section>

      <div className="page-heading">
        <h1>Каталог проектов</h1>
        <p>
          Выбирай проекты, которые соответствуют
          твоим интересам и навыкам.
        </p>
      </div>

      <section className="card filters-card">
        <div className="filters-heading">
          <SlidersHorizontal size={19} />
          <h3>Поиск и фильтрация</h3>

          <button
            className="reset-filters"
            onClick={resetFilters}
          >
            Сбросить фильтры
          </button>
        </div>

        <div className="filters-grid">
          <div className="search-field">
            <Search size={19} />

            <input
              className="form-control"
              placeholder="Поиск проектов..."
              aria-label="Поиск проектов"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-control"
            aria-label="Статус проекта"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Все статусы</option>
            <option value="open">Открытые</option>
            <option value="paused">
              Приостановленные
            </option>
            <option value="closed">Закрытые</option>
          </select>

          <select
            className="form-control"
            aria-label="Роль"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="">Все роли</option>

            {roles.map((item) => (
              <option
                key={item.role_id}
                value={item.role_name}
              >
                {item.role_name}
              </option>
            ))}
          </select>

          <select
            className="form-control"
            aria-label="Тег"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
          >
            <option value="">Все теги</option>

            {tags.map((item) => (
              <option
                key={item.tag_id}
                value={item.tag_name}
              >
                {item.tag_name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          Загрузка проектов...
        </div>
      ) : (
        <>
          <div className="results-heading">
            <h3>Все проекты</h3>

            <span className="text-muted">
              Найдено: {projects.length}
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="card empty-state">
              <FolderOpen size={42} strokeWidth={1.5} />
              <h3>Проекты не найдены</h3>
              <p>
                Попробуй изменить параметры поиска
                или сбросить фильтры.
              </p>

              <button
                className="btn btn-secondary"
                onClick={resetFilters}
              >
                Сбросить фильтры
              </button>
            </div>
          ) : (
            <div className="projects-grid">
              {projects.map((project) => (
                <article
                  className="card project-card"
                  key={project.project_id}
                >
                  <div className="project-card-top">
                    <div className="project-icon">
                      <Code2 size={25} />
                    </div>

                    <span
                      className={
                        `status-badge status-${project.status}`
                      }
                    >
                      {statusNames[project.status] ||
                        project.status}
                    </span>
                  </div>

                  <span className="project-code">
                    {project.project_code}
                  </span>

                  <h3>{project.title}</h3>

                  <p className="project-description">
                    {project.description ||
                      'Описание отсутствует'}
                  </p>

                  <div className="project-meta">
                    <div>
                      <UserRound size={16} />
                      {project.owner_name}
                    </div>

                    <div>
                      <CalendarDays size={16} />
                      До {formatDate(project.deadline)}
                    </div>
                  </div>

                  <div className="project-card-footer">
                    <div className="project-seats">
                      <Users size={18} />

                      <span>
                        Свободных мест:
                        <strong>
                          {' '}{project.available_seats}
                        </strong>
                      </span>
                    </div>

                    <button
                      className="btn btn-primary"
                      disabled={detailsLoading}
                      onClick={() =>
                        openProject(project.project_id)
                      }
                    >
                      Подробнее
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {details && (
        <div
          className="modal-overlay"
          onClick={() => { if (!submitting) setDetails(null); }}
        >
          <section
            className="project-modal"
            role="dialog"
            aria-modal="true"
            aria-label={details.project.title}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="project-code">
                  {details.project.project_code}
                </span>

                <h2>{details.project.title}</h2>
              </div>

              <button
                className="btn-icon"
                aria-label="Закрыть"
                onClick={() => { if (!submitting) setDetails(null); }}
              >
                <X size={21} />
              </button>
            </div>

            <div className="modal-body">
              <span
                className={
                  `status-badge status-${details.project.status}`
                }
              >
                {statusNames[details.project.status] ||
                  details.project.status}
              </span>

              <p className="modal-description">
                {details.project.description}
              </p>

              <div className="project-meta">
                <div>
                  <UserRound size={17} />
                  Капитан: {details.project.owner_name}
                </div>

                <div>
                  <CalendarDays size={17} />
                  Срок: {formatDate(details.project.deadline)}
                </div>
              </div>

              <div className="project-tags">
                {details.tags.map((item) => (
                  <span
                    className="tag"
                    key={item.tag_id}
                  >
                    {item.tag_name}
                  </span>
                ))}
              </div>

              <h3 className="roles-heading">
                Роли в проекте
              </h3>

              {details.roles.length === 0 && (
                <p className="text-muted">
                  Роли пока не добавлены.
                </p>
              )}

              {details.roles.map((item) => (
                <div
                  className="role-card"
                  key={item.project_role_id}
                >
                  <div className="role-card-heading">
                    <h4>{item.role_name}</h4>

                    <span
                      className={
                        `status-badge ${
                          item.available_seats > 0
                            ? 'status-open'
                            : 'status-closed'
                        }`
                      }
                    >
                      {item.available_seats > 0
                        ? `Свободно: ${item.available_seats}`
                        : 'Мест нет'}
                    </span>
                  </div>

                  <p>
                    {item.requirements ||
                      'Требования не указаны'}
                  </p>

                  <div className="role-progress">
                    <div
                      style={{
                        width: `${
                          item.seats_total > 0
                            ? item.seats_filled /
                              item.seats_total * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>

                  <span className="text-muted">
                    Занято {item.seats_filled} из{' '}
                    {item.seats_total} мест
                  </span>
                  <div className="role-actions">
                    {Number(details.project.owner_id) === userId ? (
                      <span className="text-muted">Это ваш проект</span>
                    ) : (
                      <button
                        className="btn btn-primary"
                        disabled={submitting || item.available_seats <= 0 || details.project.status !== 'open' || submittedRoles.includes(item.project_role_id)}
                        onClick={() => selectApplicationRole(item)}
                      >
                        {submittedRoles.includes(item.project_role_id) ? 'Заявка отправлена' : 'Подать заявку'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {applicationSuccess && (
              <div className="application-feedback" role="status">
                <div className="alert alert-success">{applicationSuccess}</div>
              </div>
            )}
            {selectedRole && (
              <div className="application-form">
                <h3>Отправка заявки</h3>
                <p className="text-muted">Выбранная роль: {selectedRole.role_name}</p>
                <label htmlFor="application-message">Сопроводительное сообщение</label>
                <textarea
                  id="application-message"
                  className="form-control application-textarea"
                  placeholder="Расскажи о своих навыках и почему хочешь присоединиться к проекту..."
                  value={applicationMessage}
                  maxLength={2000}
                  disabled={submitting}
                  onChange={e => setApplicationMessage(e.target.value)}
                />
                <span className="character-counter">{applicationMessage.length} / 2000</span>
                {applicationError && <div className="alert alert-error" role="alert">{applicationError}</div>}
                <div className="application-form-actions">
                  <button className="btn btn-secondary" disabled={submitting} onClick={() => {
                    setSelectedRole(null);
                    setApplicationError('');
                  }}>Отмена</button>
                  <button className="btn btn-primary" disabled={submitting} onClick={submitApplication}>
                    {submitting ? 'Отправка...' : 'Отправить заявку'}
                  </button>
                </div>
              </div>
            )}
            <div className="modal-footer">
              <button
                className="btn btn-secondary"
                onClick={() => { if (!submitting) setDetails(null); }}
              >
                Закрыть
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
