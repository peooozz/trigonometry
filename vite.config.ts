import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import handler from './api/tts.ts';

function getProc(): { env: Record<string, string | undefined>; cwd: () => string } {
  return (
    globalThis as unknown as {
      process: { env: Record<string, string | undefined>; cwd: () => string };
    }
  ).process;
}

function localTtsProxyPlugin(env: Record<string, string>): Plugin {
  const attachMiddleware = (middlewares: {
    use: (
      path: string,
      fn: (req: Parameters<typeof handler>[0], res: Parameters<typeof handler>[1]) => void
    ) => void;
  }) => {
    middlewares.use('/api/tts', (req, res) => {
      const proc = getProc();
      if (env.ELEVENLABS_API_KEY && !proc.env.ELEVENLABS_API_KEY) {
        proc.env.ELEVENLABS_API_KEY = env.ELEVENLABS_API_KEY;
      }
      if (env.VITE_ELEVENLABS_API_KEY && !proc.env.VITE_ELEVENLABS_API_KEY) {
        proc.env.VITE_ELEVENLABS_API_KEY = env.VITE_ELEVENLABS_API_KEY;
      }
      void handler(req, res);
    });
  };

  return {
    name: 'local-elevenlabs-tts-proxy',
    configureServer(server) {
      attachMiddleware(server.middlewares as unknown as Parameters<typeof attachMiddleware>[0]);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares as unknown as Parameters<typeof attachMiddleware>[0]);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, getProc().cwd(), '');
  return {
    plugins: [react(), tailwindcss(), localTtsProxyPlugin(env)],
    build: {
      target: 'es2022',
      sourcemap: false,
    },
  };
});
