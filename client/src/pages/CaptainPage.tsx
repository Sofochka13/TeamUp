
import { useEffect, useState } from 'react';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  UserRound,
  GraduationCap,
  Briefcase,
  CalendarDays,
  FileText,
  Users,
} from 'lucide-react';

import {
  getCaptainApplications,
  reviewApplication,
} from '../services/api';

import type {
  CaptainApplication,
  ReviewDecision,
} from '../types';

interface Props {
  userId: number;
}

const statuses = {
  pending: 'На рассмотрении',
  accepted: 'Принята',
  rejected: 'Отклонена',
  withdrawn: 'Отозвана',
};

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('ru-RU');
}

export default function CaptainPage({ userId }: Props) {
  const [applications, setApplications] =
    useState<CaptainApplication[]>([]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refresh, setRefresh] = useState(0);

  const [confirmation, setConfirmation] = useState<{
    application: CaptainApplication;
    decision: ReviewDecision;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadApplications() {
      setLoading(true);
      setError('');

      try {
        const data = await getCaptainApplications(userId);

        if (!cancelled) {
          setApplications(data);
        }
      } catch (err) {
        if (!cancelled) {
          setApplications([]);
          setError(
            err instanceof Error
              ? err.message
              : 'Не удалось загрузить заявки',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadApplications();

    return () => {
      cancelled = true;
    };
  }, [userId, refresh]);

  useEffect(() => {
    setProjectFilter('all');
    setStatusFilter('all');
    setConfirmation(null);
    setSuccess('');
  }, [userId]);

  const projects = Array.from(
    new Map(
      applications.map((item) => [
        item.project_id,
        item.project_title,
      ]),
    ).entries(),
  );

  const filteredApplications = applications.filter(
    (item) =>
      (statusFilter === 'all' ||
        item.status === statusFilter) &&
      (projectFilter === 'all' ||
        String(item.project_id) === projectFilter),
  );

  const counters = [
    {
      label: 'Всего заявок',
      value: applications.length,
      icon: ClipboardList,
      color: 'purple',
    },
    {
      label: 'На рассмотрении',
      value: applications.filter(
        (item) => item.status === 'pending',
      ).length,
      icon: Clock,
      color: 'orange',
    },
    {
      label: 'Принято',
      value: applications.filter(
        (item) => item.status === 'accepted',
      ).length,
      icon: CheckCircle2,
      color: 'green',
    },
    {
      label: 'Отклонено',
      value: applications.filter(
        (item) => item.status === 'rejected',
      ).length,
      icon: XCircle,
      color: 'red',
    },
  ];

  async function handleReview() {
    if (!confirmation || processing) return;

    setProcessing(true);
    setError('');
    setSuccess('');

    try {
      await reviewApplication(
        confirmation.application.application_id,
        userId,
        confirmation.decision,
      );

      setSuccess(
        confirmation.decision === 'accepted'
          ? 'Заявка успешно принята. Участник добавлен в команду.'
          : 'Заявка успешно отклонена.',
      );

      setConfirmation(null);
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось рассмотреть заявку',
      );

      setConfirmation(null);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <h1>Панель капитана</h1>
        <p>
          Управляй входящими заявками и формируй
          команду своих проектов.
        </p>
      </div>

      {!loading && (
        <div className="application-stats">
          {counters.map((item) => (
            <div className="application-stat" key={item.label}>
              <div className={`stat-icon ${item.color}`}>
                <item.icon size={22} />
              </div>

              <div>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="applications-toolbar captain-toolbar">
        <div className="application-filters">
          <label htmlFor="captain-project">
            Проект
          </label>

          <select
            id="captain-project"
            value={projectFilter}
            onChange={(event) =>
              setProjectFilter(event.target.value)
            }
          >
            <option value="all">Все проекты</option>

            {projects.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </div>

        <div className="application-filters">
          <label htmlFor="captain-status">
            Статус заявки
          </label>

          <select
            id="captain-status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
          >
            <option value="all">Все заявки</option>
            <option value="pending">На рассмотрении</option>
            <option value="accepted">Принятые</option>
            <option value="rejected">Отклонённые</option>
            <option value="withdrawn">Отозванные</option>
          </select>
        </div>

        <button
          className="applications-refresh"
          disabled={loading || processing}
          onClick={() => {
            setSuccess('');
            setRefresh((value) => value + 1);
          }}
        >
          <RefreshCw size={17} />
          Обновить
        </button>
      </div>

      {success && (
        <div className="captain-success">
          <CheckCircle2 size={20} />
          {success}
        </div>
      )}

      {error && (
        <div className="applications-error captain-error">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card empty-state">
          <RefreshCw size={36} />
          <h3>Загрузка заявок...</h3>
        </div>
      ) : (
        <>
          <div className="applications-list-heading">
            <h2>Входящие заявки</h2>
            <span>
              Найдено: {filteredApplications.length}
            </span>
          </div>

          {filteredApplications.length === 0 ? (
            <div className="card empty-state">
              <ClipboardList size={40} strokeWidth={1.5} />
              <h3>Заявки не найдены</h3>
              <p>
                Здесь будут отображаться входящие
                заявки на твои проекты.
              </p>
            </div>
          ) : (
            <div className="applications-list">
              {filteredApplications.map((application) => (
                <article
                  className="application-card captain-card"
                  key={application.application_id}
                >
                  <div className="application-card-header">
                    <div className="captain-avatar">
                      {application.first_name.charAt(0)}
                      {application.last_name.charAt(0)}
                    </div>

                    <div className="application-project-title">
                      <span>
                        КАНДИДАТ № {application.applicant_id}
                      </span>

                      <h3>
                        {application.first_name}{' '}
                        {application.last_name}
                      </h3>

                      <p>
                        {application.specialization ||
                          'Специализация не указана'}
                      </p>
                    </div>

                    <div
                      className={
                        `application-badge ${application.status}`
                      }
                    >
                      {statuses[application.status]}
                    </div>
                  </div>

                  <div className="captain-user-info">
                    <span>
                      <GraduationCap size={17} />
                      {application.university ||
                        'Университет не указан'}
                    </span>

                    <span>
                      <UserRound size={17} />
                      ID пользователя: {application.applicant_id}
                    </span>
                  </div>

                  <div className="captain-project-info">
                    <div className="captain-project-row">
                      <div className="captain-project-icon">
                        <Briefcase size={21} />
                      </div>

                      <div className="captain-project-text">
                        <span>
                          {application.project_code}
                        </span>
                        <strong>
                          {application.project_title}
                        </strong>
                        <p>{application.role_name}</p>
                      </div>

                      <div
                        className={
                          `captain-seats ${
                            application.available_seats > 0
                              ? 'available'
                              : 'unavailable'
                          }`
                        }
                      >
                        <Users size={15} />

                        {application.available_seats > 0
                          ? `Свободно: ${application.available_seats}`
                          : 'Мест нет'}
                      </div>
                    </div>

                    <div className="captain-progress">
                      <div
                        style={{
                          width: `${
                            application.seats_total > 0
                              ? Math.min(
                                  100,
                                  application.seats_filled /
                                    application.seats_total *
                                    100,
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>

                    <p className="captain-progress-label">
                      Занято {application.seats_filled} из{' '}
                      {application.seats_total} мест
                    </p>
                  </div>

                  <div className="application-message">
                    <div className="application-message-title">
                      <FileText size={16} />
                      Сопроводительное сообщение
                    </div>

                    <p>
                      {application.message ||
                        'Сообщение отсутствует'}
                    </p>
                  </div>

                  <div className="application-card-footer">
                    <span>
                      <CalendarDays size={16} />
                      Отправлена:{' '}
                      {formatDate(application.created_at)}
                    </span>

                    {application.reviewed_at && (
                      <span>
                        Рассмотрена:{' '}
                        {formatDate(application.reviewed_at)}
                      </span>
                    )}

                    <span className="application-number">
                      Заявка № {application.application_id}
                    </span>
                  </div>

                  {application.status === 'pending' && (
                    <div className="captain-actions">
                      {application.available_seats <= 0 && (
                        <p className="captain-warning">
                          На выбранную роль нет свободных мест
                        </p>
                      )}

                      <button
                        className="captain-reject"
                        disabled={processing}
                        onClick={() =>
                          setConfirmation({
                            application,
                            decision: 'rejected',
                          })
                        }
                      >
                        <XCircle size={18} />
                        Отклонить
                      </button>

                      <button
                        className="captain-accept"
                        disabled={
                          processing ||
                          application.available_seats <= 0
                        }
                        onClick={() =>
                          setConfirmation({
                            application,
                            decision: 'accepted',
                          })
                        }
                      >
                        <CheckCircle2 size={18} />
                        Принять в команду
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {confirmation && (
        <div className="captain-confirm-overlay">
          <div
            className="captain-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <div
              className={`captain-confirm-icon ${
                confirmation.decision === 'accepted'
                  ? 'accept'
                  : 'reject'
              }`}
            >
              {confirmation.decision === 'accepted' ? (
                <CheckCircle2 size={32} />
              ) : (
                <XCircle size={32} />
              )}
            </div>

            <h2 id="confirm-title">
              {confirmation.decision === 'accepted'
                ? 'Принять заявку?'
                : 'Отклонить заявку?'}
            </h2>

            <p>
              Кандидат:{' '}
              <strong>
                {confirmation.application.first_name}{' '}
                {confirmation.application.last_name}
              </strong>
            </p>

            <p>
              Проект:{' '}
              <strong>
                {confirmation.application.project_title}
              </strong>
            </p>

            <p>
              Роль: {confirmation.application.role_name}
            </p>

            <div className="captain-confirm-actions">
              <button
                className="captain-cancel"
                disabled={processing}
                onClick={() => setConfirmation(null)}
              >
                Отмена
              </button>

              <button
                className={
                  confirmation.decision === 'accepted'
                    ? 'captain-accept'
                    : 'captain-reject'
                }
                disabled={processing}
                onClick={handleReview}
              >
                {processing
                  ? 'Обработка...'
                  : 'Подтвердить'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
