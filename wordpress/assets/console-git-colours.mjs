// Git output colouring (CiM 1.0.2, ADR 0062). A pure function of one transcript entry's command
// and output text: it never changes the text, only divides each line into segments that carry a
// role. Roles follow git's own default colours (color.ui=auto): status sections, diffs, diffstat
// bars, log and reflog decorations, branch lists, and error, warning and hint prefixes. Themes
// decide what each role looks like; the blue teaching themes render every role in console text.

export const GIT_COLOUR_ROLES = Object.freeze([
  'old', 'new', 'hunk', 'meta', 'hash', 'head', 'local', 'remote', 'tag', 'advice'
]);

const isGit = command => typeof command === 'string' && /^git(\s|$)/.test(command.trim());
const seg = (text, role = null) => ({ text, role });

function decorations(inner) {
  // "HEAD -> main, origin/main, tag: v1.0" -> coloured segments with the separators left plain.
  const out = [];
  inner.split(', ').forEach((item, index) => {
    if (index > 0) out.push(seg(', '));
    let m;
    if ((m = /^(HEAD)( -> )(.+)$/.exec(item))) { out.push(seg(m[1] + m[2], 'head'), seg(m[3], 'local')); return; }
    if (item === 'HEAD') { out.push(seg(item, 'head')); return; }
    if ((m = /^(tag: )(.+)$/.exec(item))) { out.push(seg(m[1] + m[2], 'tag')); return; }
    out.push(seg(item, /^(origin|upstream)\//.test(item) ? 'remote' : 'local'));
  });
  return out;
}

function hashLine(text) {
  // log --oneline, reflog, show --oneline: "<hash> (<decorations>) rest" or "commit <hash> (...)".
  const m = /^(commit )?([0-9a-f]{7,40})( \(([^)]*)\))?(.*)$/.exec(text);
  if (!m) return null;
  const out = [seg((m[1] ?? '') + m[2], 'hash')];
  if (m[3] !== undefined) out.push(seg(' ('), ...decorations(m[4]), seg(')'));
  if (m[5]) out.push(seg(m[5]));
  return out;
}

const STATUS_SECTIONS = new Map([
  ['Changes to be committed:', 'new'],
  ['Changes not staged for commit:', 'old'],
  ['Untracked files:', 'old'],
  ['Unmerged paths:', 'old']
]);

// Returns one segment list per output line, or null for a line left as authored.
export function gitOutputSegments(command, lines) {
  const texts = Array.isArray(lines) ? lines.map(line => String(line?.text ?? '')) : [];
  if (!isGit(command)) return texts.map(() => null);
  const verb = command.trim().split(/\s+/)[1] ?? '';
  const short = verb === 'status' && /\s(-s|--short|--porcelain)\b/.test(command);
  let section = null;
  let inDiff = false;
  return texts.map(text => {
    let m;
    if (STATUS_SECTIONS.has(text)) { section = STATUS_SECTIONS.get(text); return null; }
    if (/^(error|fatal):/.test(text)) return [seg(text, 'old')];
    if ((m = /^(warning:|hint:)(.*)$/.exec(text))) return [seg(m[1], 'advice'), seg(m[2])];
    if (/^ ! \[(rejected|remote rejected)\]/.test(text)) return [seg(text, 'old')];
    if (/^diff --(git|cc) /.test(text)) { inDiff = true; return [seg(text, 'meta')]; }
    if (inDiff && /^(index |--- |\+\+\+ |new file mode|deleted file mode|similarity index|rename (from|to) |old mode|new mode)/.test(text)) return [seg(text, 'meta')];
    if ((m = /^(@@@? [^@]+ @@@?)(.*)$/.exec(text))) { inDiff = true; return [seg(m[1], 'hunk'), ...(m[2] ? [seg(m[2])] : [])]; }
    if (inDiff && /^\+/.test(text)) return [seg(text, 'new')];
    if (inDiff && /^-/.test(text)) return [seg(text, 'old')];
    if (/^\(\d+\/\d+\) .+\[[a-z,?]+\]\?/.test(text)) return [seg(text, 'hunk')];
    if ((m = /^( .*?\|\s+\d+ )(\+*)(-*)$/.exec(text))) {
      return [seg(m[1]), ...(m[2] ? [seg(m[2], 'new')] : []), ...(m[3] ? [seg(m[3], 'old')] : [])];
    }
    if (short && (m = /^([ MADRCU?!])([ MADRCU?!]) (.+)$/.exec(text))) {
      if (m[1] === '?' || m[1] === '!') return [seg(m[1] + m[2], 'old'), seg(' ' + m[3])];
      return [seg(m[1], m[1] === ' ' ? null : 'new'), seg(m[2], m[2] === ' ' ? null : 'old'), seg(' ' + m[3])];
    }
    if (section !== null && /^(\t| {4,})\S/.test(text) && !/^\s*\(/.test(text)) {
      const lead = /^\s*/.exec(text)[0];
      return [seg(lead), seg(text.slice(lead.length), section)];
    }
    if (verb === 'branch') {
      if ((m = /^(\* )(\S+)(.*)$/.exec(text))) return [seg(m[1]), seg(m[2], 'local'), seg(m[3])];
      if ((m = /^(  )(remotes\/\S+)(.*)$/.exec(text))) return [seg(m[1]), seg(m[2], 'remote'), seg(m[3])];
    }
    if (['log', 'reflog', 'show', 'cherry', 'stash'].includes(verb) || /^commit [0-9a-f]{7,40}/.test(text)) {
      const h = hashLine(text);
      if (h) return h;
    }
    return null;
  });
}

// Splits a prompt such as "~/localis/handbook (main) $" into path, branch and symbol segments.
// The joined text is always exactly the authored prompt.
export function promptSegments(prompt) {
  const text = String(prompt ?? '');
  const m = /^(.*?)( \()([^()]+)(\))( )?([$#%>❯])$/.exec(text);
  if (!m) {
    const s = /^(.*?)( ?)([$#%>❯])$/.exec(text);
    if (!s || !s[1] || /^[$#%>❯]+$/.test(s[1])) return [seg(text, 'symbol')];
    return [seg(s[1], 'path'), ...(s[2] ? [seg(s[2])] : []), seg(s[3], 'symbol')];
  }
  return [seg(m[1], 'path'), seg(m[2], 'open'), seg(m[3], 'branch'), seg(m[4], 'close'), ...(m[5] ? [seg(m[5])] : []), seg(m[6], 'symbol')];
}
