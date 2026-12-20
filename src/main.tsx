import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import AdminApp from './admin/AdminApp.tsx';
import './index.css';

const pathname = window.location.pathname.replace(/\/+$/, '');
const isAdminRoute = pathname === '/admin' || pathname === '/admin.html' || window.location.hash === '#admin';

createRoot(document.getElementById('root')!).render(isAdminRoute ? <AdminApp /> : <App />);
