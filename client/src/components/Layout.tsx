
import type { ReactNode } from 'react';
import {
  Users,
  LayoutGrid,
  Send,
  ClipboardList,
  BarChart3,
  ChevronDown,
  GraduationCap,
} from 'lucide-react';

export type Page =
  | 'projects'
  | 'applications'
  | 'captain'
  | 'statistics';

interface LayoutProps {
  page: Page;
  onPageChange: (page: Page) => void;
  userId: number;
  onUserChange: (id: number) => void;
  children: ReactNode;
}

const navigation = [
  {
    id: 'projects' as const,
    title: 'Каталог проектов',
    icon: LayoutGrid,
  },
  {
    id: 'applications' as const,
    title: 'Мои заявки',
    icon: Send,
  },
  {
    id: 'captain' as const,
    title: 'Панель капитана',
    icon: ClipboardList,
  },
  {
    id: 'statistics' as const,
    title: 'Статистика',
    icon: BarChart3,
  },
];

export default function Layout({
  page,
  onPageChange,
  userId,
  onUserChange,
  children,
}: LayoutProps) {
  const currentPage = navigation.find(
    (item) => item.id === page
  );

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Users size={25} />
          </div>

          <div>
            <div className="brand-name">TeamUp</div>
            <div className="brand-description">
              Найди свою команду
            </div>
          </div>
        </div>

        <div className="sidebar-label">
          РАБОЧЕЕ ПРОСТРАНСТВО
        </div>

        <nav className="navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${
                  page === item.id ? 'nav-active' : ''
                }`}
                onClick={() => onPageChange(item.id)}
              >
                <Icon size={20} strokeWidth={1.8} />
                <span>{item.title}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="education-card">
            <GraduationCap size={24} />

            <div>
              <strong>TeamUp Platform</strong>
              <p>Студенческие проекты</p>
            </div>
          </div>

          <div className="sidebar-version">
            TeamUp · Версия 1.0
          </div>
        </div>
      </aside>

      <div className="main-layout">
        <header className="topbar">
          <div className="topbar-title">
            {currentPage?.title}
          </div>

          <div className="user-switcher">
            <div className="user-avatar">
              <Users size={19} />
            </div>

            <div className="user-select-wrapper">
              <span className="user-label">
                Текущий пользователь
              </span>

              <select
                aria-label="Текущий пользователь"
                value={userId}
                onChange={(event) =>
                  onUserChange(Number(event.target.value))
                }
              >
                <option value={1}>
                  Капитан — ID 1
                </option>

                <option value={5}>
                  Иван Кузнецов
                </option>

                <option value={13}>
                  Павел Новиков
                </option>

                <option value={14}>
                  Виктория Фёдорова
                </option>
              </select>
            </div>

            <ChevronDown size={16} />
          </div>
        </header>

        <main className="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
