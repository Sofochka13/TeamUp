
import { useEffect, useState } from 'react';
import {
  Send,
  CalendarDays,
  Briefcase,
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  RefreshCw,
  FileText,
} from 'lucide-react';

import { getUserApplications } from '../services/api';
import type { Application } from '../types';

interface Props {
  userId: number;
}

const statuses = {
  pending: {
    label: 'На рассмотрении',
    icon: Clock,
    className: 'pending',
  },
  accepted: {
    label: 'Принята',
    icon: CheckCircle2,
    className: 'accepted',
  },
  rejected: {
    label: 'Отклонена',
    icon: XCircle,
    className: 'rejected',
  },
  withdrawn: {
    label: 'Отозвана',
    icon: Ban,
    className: 'withdrawn',
  },
};

function formatDate(value: string | null) {
  if (!value) return '—';

  return new Date(value).toLocaleDateString('ru-RU');
}

export default function MyApplicationsPage({ userId }: Props) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadApplications() {
      setLoading(true);
      setError('');

      try {
        const data = await getUserApplications(userId);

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

  const filteredApplications = applications.filter(
    (application) =>
      filter === 'all' || application.status === filter,
  );

  const counters = [
    {
      label: 'Всего заявок',
      value: applications.length,
      icon: Send,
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

  return (
    <>
      <div className="page-heading">
        <h1>Мои заявки</h1>
        <p>
          Отслеживай статус своих заявок на участие
          в проектах.
        </p>
      </div>

      {!loading && !error && (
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

      <div className="applications-toolbar">
        <div className="application-filters">
          <label htmlFor="application-filter">
            Статус заявки
          </label>

          <select
            id="application-filter"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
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
          onClick={() => setRefresh((value) => value + 1)}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Обновить
        </button>
      </div>

      {loading ? (
        <div className="card empty-state">
          <RefreshCw size={36} />
          <h3>Загрузка заявок...</h3>
        </div>
      ) : error ? (
        <div className="applications-error">
          {error}
        </div>
      ) : (
        <>
          <div className="applications-list-heading">
            <h2>Отправленные заявки</h2>
            <span>Найдено: {filteredApplications.length}</span>
          </div>

          {filteredApplications.length === 0 ? (
            <div className="card empty-state">
              <Send size={40} strokeWidth={1.5} />
              <h3>Заявки не найдены</h3>
              <p>
                Здесь появятся заявки, соответствующие
                выбранному фильтру.
              </p>
            </div>
          ) : (
            <div className="applications-list">
              {filteredApplications.map((application) => {
                const status =
                  statuses[
                    application.status as keyof typeof statuses
                  ];

                const StatusIcon = status?.icon || Clock;

                return (
                  <article
                    className="application-card"
                    key={application.application_id}
                  >
                    <div className="application-card-header">
                      <div className="application-project-icon">
                        <Briefcase size={23} />
                      </div>

                      <div className="application-project-title">
                        <span>{application.project_code}</span>
                        <h3>{application.project_title}</h3>
                        <p>{application.role_name}</p>
                      </div>

                      <div
                        className={`application-badge ${
                          status?.className || 'withdrawn'
                        }`}
                      >
                        <StatusIcon size={15} />
                        {status?.label || application.status}
                      </div>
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
                        Отправлена: {formatDate(application.created_at)}
                      </span>

                      {application.reviewed_at && (
                        <span>
                          Рассмотрена: {formatDate(application.reviewed_at)}
                        </span>
                      )}

                      <span className="application-number">
                        Заявка № {application.application_id}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}
