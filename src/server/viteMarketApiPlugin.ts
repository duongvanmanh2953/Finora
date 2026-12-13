import type { Plugin } from 'vite';
import './envLoader';

export function viteMarketApiPlugin(): Plugin {
  return {
    name: 'finora-unified-api-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const { handleUnifiedApiRequest } = await import('./unifiedApiHandler');
          const handled = await handleUnifiedApiRequest(req, res);
          if (!handled) {
            next();
          }
        } catch (err) {
          next(err);
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const { handleUnifiedApiRequest } = await import('./unifiedApiHandler');
          const handled = await handleUnifiedApiRequest(req, res);
          if (!handled) {
            next();
          }
        } catch (err) {
          next(err);
        }
      });
    }
  };
}

