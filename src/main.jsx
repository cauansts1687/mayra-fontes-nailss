import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

window.__ENV__ = {
  VITE_SUPABASE_URL:
    import.meta.env.VITE_SUPABASE_URL || 'https://eneruaymkzpryyckswuq.supabase.co',
  VITE_SUPABASE_ANON_KEY:
    import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_i7nUwzJZDjRn7kcCMZHhEA_aJzPQo-v'
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
