import { defineConfig } from 'vitest/config';

// Only this checkout's tests: .claude/worktrees holds whole copies of the repository.
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
