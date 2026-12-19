import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Development only. Check read access without changing any records.
async function testConnection() {
  try {
    const { supabase } = await import('./lib/supabase.js');

    const { data, error } = await supabase
      .from('announcements')
      .select('announcement_id')
      .limit(1);

    if (error) throw error;

    console.log('✅ Supabase connected successfully!');
    console.log('Announcements:', data);
  } catch (error) {
    console.error('❌ Supabase connection failed:', error.message);
  }
}

if (import.meta.env.DEV) {
  testConnection();
}