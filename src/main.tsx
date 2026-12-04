/**
 * @file Client-side React entry point.
 * @module main
 *
 * Imports global application styles and mounts the root `App` component
 * into `#root` from `index.html`.
 */

import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/style.css';

createRoot(document.getElementById('root')!).render(<App />);
