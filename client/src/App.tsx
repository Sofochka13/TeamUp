
import { useState } from 'react';

import Layout from './components/Layout';
import type { Page } from './components/Layout';

import ProjectsPage from './pages/ProjectsPage';

import './App.css';

import MyApplicationsPage from './pages/MyApplicationsPage';
import CaptainPage from './pages/CaptainPage';
import StatisticsPage from './pages/StatisticsPage'
function App() {
  const [page, setPage] = useState<Page>('projects');
  const [userId, setUserId] = useState<number>(1);

  return (
    <Layout
      page={page}
      onPageChange={setPage}
      userId={userId}
      onUserChange={setUserId}
    >
      {page === 'projects' && (
        <ProjectsPage key={userId} userId={userId} />
      )}

      {page === 'applications' && (
        <MyApplicationsPage userId={userId} />
      )}

      {page === 'captain' && (
        <CaptainPage key={userId} userId={userId} />
      )}

            {page === 'statistics' && <StatisticsPage />}
          </Layout>
        );
      }

export default App;
