// Development-only entry. Served by `npm run dev` at /design-system/; it is not
// a Vite build input, so it never ships in `dist/`.
import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '../styles/global.css';
import '../styles/tailwind.css';
import './showcase.css';
import ShowcasePage from './ShowcasePage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><ShowcasePage /></React.StrictMode>,
);
