/*
 * Where the site's data comes from (Module 17):
 *   'api'    the PHP API (the default for `npm run dev` and `npm run build`)
 *   'sample' the illustrative records in src/mocks/, for interface work
 *            without a backend: set VITE_DATA_SOURCE=sample
 *
 * vite.config.js turns the choice into the constant __SAMPLE_DATA__, so a
 * production build drops the whole mocks folder. Unit tests run without Vite
 * and use the sample data, unless they set VITE_DATA_SOURCE=api.
 */
/* global __SAMPLE_DATA__ */
export const SAMPLE_MODE = typeof __SAMPLE_DATA__ === 'undefined' ? globalThis.process?.env?.VITE_DATA_SOURCE !== 'api' : __SAMPLE_DATA__;
