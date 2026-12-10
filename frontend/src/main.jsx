import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
// Global styles load before any component, so page and component stylesheets
// imported further down the tree (home.css, catalogue.css, product.css) come later in
// the bundle and can refine design-system rules of equal specificity.
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import './styles/global.css';
import './styles/tailwind.css';
import App from './App.jsx';
import { flushAccountLists, startAccountSync } from './services/accountSync.js';
import { keepTryingSite, loadSite, refreshSiteOnReturn } from './services/siteService.js';
import { onBeforeSignOut } from './store/authStore.js';

const START_LIMIT_MS = 6_000;

/*
 * Published content, menus and checkout choices load before the first render,
 * so the page doesn't change under the visitor. When the API is slow or down
 * the site still opens with its built-in content and fills in later.
 * Not a top-level await: that makes the bundler split this file differently,
 * and page stylesheets then load before the design system.
 */
async function start() {
  const loaded = await Promise.race([loadSite(), new Promise(resolve => { setTimeout(resolve, START_LIMIT_MS, false); })]);
  if (!loaded) keepTryingSite();
  refreshSiteOnReturn();
  onBeforeSignOut(flushAccountLists);
  startAccountSync();

  createRoot(document.getElementById('root')).render(
    // HashRouter keeps the existing #/ URLs, so the static build needs no server rewrites.
    <React.StrictMode><HashRouter><App /></HashRouter></React.StrictMode>,
  );
}
start();
