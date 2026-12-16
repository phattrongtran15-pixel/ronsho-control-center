import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/common/ErrorBoundary.tsx';
import './index.css';
import './styles/ronshoTokens.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary scope="root">
    <App />
  </ErrorBoundary>
);
