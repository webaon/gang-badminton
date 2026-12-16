import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');
describe('member self-row leave entry', () => {
  it('only mounts leave for the authenticated member row, independently of admin management', () => {
    const source = read('features/gangs/MembersPanel.tsx');
    expect(source).toMatch(/member\.userId === currentUserId\s*\?\s*<LeaveGangButton gangId=\{gangId\}/);
    expect(source).not.toMatch(/canManage\s*&&\s*.*LeaveGangButton/);
    expect(source).not.toContain('transferGangOwnership');
  });
});
