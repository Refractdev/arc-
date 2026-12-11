import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { CinemaRoomProvider } from './components/CinemaRoomProvider';
import './index.css';
import './design-system.css';
import './mobile-app.css';

createRoot(document.getElementById('root')!).render(
  <CinemaRoomProvider>
    <App />
  </CinemaRoomProvider>,
);
