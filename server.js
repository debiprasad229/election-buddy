/**
 * Entry Point Proxy for Server
 * Delegates execution to modular server architecture in ./server/
 */
import app, { server } from './server/index.js';
import { containsInjection, forbiddenPatterns } from './server/middleware/security.js';

export { app, server, containsInjection, forbiddenPatterns };
