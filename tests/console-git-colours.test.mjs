import test from 'node:test';
import assert from 'node:assert/strict';
import { gitOutputSegments, promptSegments } from '../wordpress/assets/console-git-colours.mjs';

const roles = segs => segs && segs.map(s => [s.text, s.role]);
const join = segs => segs.map(s => s.text).join('');

test('ADR 0062: segments never change text, for every line of every bundled lesson', async () => {
  const fs = await import('node:fs');
  for (const file of ['git-repository-practice.json', 'python-first-steps.json']) {
    const lesson = JSON.parse(fs.readFileSync(new URL(`../wordpress/experiences/${file}`, import.meta.url)));
    const entries = [];
    (function walk(o) { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (typeof o.command === 'string' && Array.isArray(o.output)) entries.push(o); Object.values(o).forEach(walk); } })(lesson);
    for (const entry of entries) {
      gitOutputSegments(entry.command, entry.output).forEach((segs, i) => { if (segs) assert.equal(join(segs), entry.output[i].text); });
    }
  }
});

test('ADR 0062: status colours follow the section, as git does', () => {
  const out = gitOutputSegments('git status', ['Changes to be committed:', '\tnew file:   a.txt', 'Changes not staged for commit:',
    '  (use "git add <file>..." to update)', '        modified:   b.txt', 'Untracked files:', '        c.txt'].map(text => ({ text })));
  assert.deepEqual(roles(out[1]), [['\t', null], ['new file:   a.txt', 'new']]);
  assert.equal(out[3], null);
  assert.deepEqual(roles(out[4])[1], ['modified:   b.txt', 'old']);
  assert.deepEqual(roles(out[6])[1], ['c.txt', 'old']);
});

test('ADR 0062: diffs, hunks, diffstat and decorations', () => {
  const diff = gitOutputSegments('git diff', ['diff --git a/f b/f', 'index 1..2 100644', '@@ -1 +1 @@ x', '-a', '+b'].map(text => ({ text })));
  assert.deepEqual(diff.map(s => s[0].role), ['meta', 'meta', 'hunk', 'old', 'new']);
  assert.deepEqual(roles(gitOutputSegments('git diff --stat', [{ text: ' f | 2 +-' }])[0]), [[' f | 2 ', null], ['+', 'new'], ['-', 'old']]);
  assert.deepEqual(roles(gitOutputSegments('git reflog', [{ text: 'a1b2c3d (HEAD -> main, origin/main, tag: v1) x' }])[0]),
    [['a1b2c3d', 'hash'], [' (', null], ['HEAD -> ', 'head'], ['main', 'local'], [', ', null], ['origin/main', 'remote'], [', ', null], ['tag: v1', 'tag'], [')', null], [' x', null]]);
  assert.deepEqual(gitOutputSegments('ls', [{ text: '-rw-r--r-- f' }]), [null]);
});

test('ADR 0062: prompts split into path, branch and symbol without changing text', () => {
  assert.deepEqual(roles(promptSegments('~/localis/handbook (main) $')),
    [['~/localis/handbook', 'path'], [' (', 'open'], ['main', 'branch'], [')', 'close'], [' ', null], ['$', 'symbol']]);
  assert.deepEqual(roles(promptSegments('>>>')), [['>>>', 'symbol']]);
  assert.deepEqual(roles(promptSegments('PS C:\\repo>')), [['PS C:\\repo', 'path'], ['>', 'symbol']]);
});
