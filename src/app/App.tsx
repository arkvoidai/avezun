import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from '@/app/AppRoutes';
import { GlobalErrorBoundary } from '@/components/ErrorBoundary';

export default function App() {
  return (
    <BrowserRouter>
      <GlobalErrorBoundary>
        <AppRoutes />
      </GlobalErrorBoundary>
    </BrowserRouter>
  );
}
