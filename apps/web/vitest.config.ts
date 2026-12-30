import path from 'node:path'
import dotenv from 'dotenv'
import { defineConfig } from 'vitest/config'

// .envファイルを読み込む
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') })

export default defineConfig({
  // tsconfig は Next.js 向けに jsx: preserve のため、テストでは JSX（共有画像の描画）をここで変換する
  oxc: {
    jsx: { runtime: 'automatic' },
  },
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./__tests__/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['lib/api/**'],
    },
    include: ['__tests__/**/*.{test,spec}.ts'],
    exclude: ['node_modules', '.next'],
    // テストの逐次実行（DB操作が競合しないように）
    pool: 'forks',
    fileParallelism: false,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
      '@repo/api-client': path.resolve(
        __dirname,
        '../../packages/api-client/src'
      ),
      '@repo/shared-types': path.resolve(
        __dirname,
        '../../packages/shared-types/src'
      ),
      '@repo/shared-domain': path.resolve(
        __dirname,
        '../../packages/shared-domain/src'
      ),
      '@repo/shared-utils': path.resolve(
        __dirname,
        '../../packages/shared-utils/src'
      ),
      '@repo/database': path.resolve(__dirname, '../../packages/database/src'),
      '@repo/theme': path.resolve(__dirname, '../../packages/theme/src'),
      '@repo/firebase-auth-server': path.resolve(
        __dirname,
        '../../packages/firebase-auth-server/src'
      ),
    },
  },
})
