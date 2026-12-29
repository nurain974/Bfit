import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useModules } from './hooks/useModules';
import { useTheme } from './hooks/useTheme';
import { DashboardPage } from './pages/DashboardPage';
import { SectionPlaceholderPage } from './pages/SectionPlaceholderPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const { preference, resolvedTheme, setPreference, toggleTheme } = useTheme();
  const { modules, toggleModule } = useModules();

  return (
    <Layout
      resolvedTheme={resolvedTheme}
      themePreference={preference}
      onToggleTheme={toggleTheme}
    >
      <Routes>
        <Route path="/" element={<DashboardPage modules={modules} />} />
        <Route path="/log" element={<SectionPlaceholderPage titleKey="nav.log" />} />
        <Route path="/training" element={<SectionPlaceholderPage titleKey="nav.training" />} />
        <Route path="/nutrition" element={<SectionPlaceholderPage titleKey="nav.nutrition" />} />
        <Route path="/progress" element={<SectionPlaceholderPage titleKey="nav.progress" />} />
        <Route path="/journey" element={<SectionPlaceholderPage titleKey="nav.journey" />} />
        <Route path="/expenses" element={<SectionPlaceholderPage titleKey="nav.expenses" />} />
        <Route path="/recap" element={<SectionPlaceholderPage titleKey="nav.recap" />} />
        <Route
          path="/settings"
          element={
            <SettingsPage
              themePreference={preference}
              onChangeTheme={setPreference}
              modules={modules}
              onToggleModule={toggleModule}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
