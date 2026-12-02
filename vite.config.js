import { defineConfig } from 'vite';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

// The dev server answers unknown paths with the portfolio's index.html, so a folder page in public/ like
// /hoop-shoot/ showed the portfolio instead of its own index.html. Production hosting (and `vite preview`)
// already serves those folders correctly; this makes the dev server match.
const publicFolderIndex = () => ({
  name: 'public-folder-index',
  configureServer(server) {
    const root = server.config.publicDir;
    server.middlewares.use((req, _res, next) => {
      const path = (req.url || '').split('?')[0];
      if (path !== '/' && path.endsWith('/')) {
        const file = join(root, path, 'index.html');
        if (existsSync(file) && statSync(file).isFile()) req.url = path + 'index.html';
      }
      next();
    });
  }
});

export default defineConfig({ plugins: [publicFolderIndex()] });
