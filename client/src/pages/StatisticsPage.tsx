import { useEffect, useState } from 'react'
import {
  Users,
  FolderKanban,
  Briefcase,
  Send,
  UsersRound,
  Layers,
  Database,
  RefreshCw,
  BarChart3,
  AlertCircle,
} from 'lucide-react'

import { getDatabaseStats } from '../services/api'
import type { DatabaseStats } from '../types'

export default function StatisticsPage() {
  const [stats, setStats] = useState<DatabaseStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadStatistics() {
    setLoading(true)
    setError('')

    try {
      const data = await getDatabaseStats()
      setStats(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось загрузить статистику',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadStatistics()
  }, [])

  const indicators = [
    {
      title: 'Пользователи',
      value: stats?.users,
      description: 'Зарегистрированные пользователи',
      icon: Users,
      color: 'purple',
    },
    {
      title: 'Проекты',
      value: stats?.projects,
      description: 'Проекты на платформе',
      icon: FolderKanban,
      color: 'blue',
    },
    {
      title: 'Роли в проектах',
      value: stats?.project_roles,
      description: 'Позиции в проектных командах',
      icon: Briefcase,
      color: 'orange',
    },
    {
      title: 'Отправленные заявки',
      value: stats?.applications,
      description: 'Заявки на участие в проектах',
      icon: Send,
      color: 'purple',
    },
    {
      title: 'Участники команд',
      value: stats?.memberships,
      description: 'Записи об участии в проектах',
      icon: UsersRound,
      color: 'green',
    },
    {
      title: 'Профессиональные роли',
      value: stats?.roles,
      description: 'Роли в справочнике платформы',
      icon: Layers,
      color: 'blue',
    },
  ]

  return (
    <>
      <div className="page-heading">
        <h1>Статистика</h1>
        <p>
          Общие показатели платформы TeamUp
          и данные о её участниках.
        </p>
      </div>

      <div className="statistics-banner">
        <div className="statistics-banner-icon">
          <BarChart3 size={36} />
        </div>

        <div>
          <h2>TeamUp в цифрах</h2>
          <p>
            Актуальная информация о проектах,
            пользователях и командах платформы.
          </p>
        </div>
      </div>

      <div className="statistics-toolbar">
        <h2>Основные показатели</h2>

        <button
          className="statistics-refresh"
          onClick={loadStatistics}
          disabled={loading}
        >
          <RefreshCw
            size={18}
            className={loading ? 'statistics-spin' : ''}
          />
          {loading ? 'Загрузка...' : 'Обновить'}
        </button>
      </div>

      {error && (
        <div className="statistics-error">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      <div className="statistics-grid">
        {indicators.map((item) => {
          const Icon = item.icon

          return (
            <div
              className="statistics-card"
              key={item.title}
            >
              <div
                className={`statistics-icon ${item.color}`}
              >
                <Icon size={25} strokeWidth={1.8} />
              </div>

              <span className="statistics-label">
                {item.title}
              </span>

              <strong className="statistics-value">
                {loading ? '...' : item.value ?? '—'}
              </strong>

              <p className="statistics-description">
                {item.description}
              </p>
            </div>
          )
        })}
      </div>

      <div className="statistics-source">
        <div className="statistics-icon green">
          <Database size={25} />
        </div>

        <div className="statistics-source-text">
          <h3>Источник данных</h3>
          <p>MySQL · teamup_db</p>
          <span>
            Данные загружаются с сервера TeamUp
            через REST API.
          </span>
        </div>

        <div className="statistics-connection">
          <span />
          {loading
            ? 'Подключение...'
            : error
              ? 'Ошибка загрузки'
              : 'Данные получены'}
        </div>
      </div>
    </>
  )
}