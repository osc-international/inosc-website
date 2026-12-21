#!/usr/bin/env node
/**
 * Publishes build output to the GitHub Pages branch (`gh-pages`).
 *
 * Layout on the branch:
 *   /                      production site (published from main)
 *   /pr-preview/pr-<n>/    preview for pull request <n>
 *
 * Each publish writes a fresh single-commit snapshot (no parent) and force-
 * pushes it with a lease. This keeps preview assets out of the branch history
 * and keeps the repository small. Callers must serialize writes (the workflows
 * share a concurrency group); the lease check plus retry protects against
 * anything that slips through.
 *
 * Modes:
 *   production              replace root files, preserve pr-preview/
 *   preview --pr <n>        replace pr-preview/pr-<n>/
 *   remove-preview --pr <n> delete pr-preview/pr-<n>/
 *
 * Environment:
 *   PAGES_CNAME   custom domain to write to CNAME in production mode (optional)
 *   REVISION      source commit label included in the commit message (optional)
 *   PAGES_BRANCH  publishing branch (default: gh-pages)
 */
import {execFileSync} from 'node:child_process';
import {lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PAGES_BRANCH = process.env.PAGES_BRANCH || 'gh-pages';
const PREVIEW_DIR = 'pr-preview';
const MAX_ATTEMPTS = 4;

type PublishMode = 'production' | 'preview' | 'remove-preview';

interface PublishOptions {
  mode: PublishMode;
  pr: string | null;
  source: string;
}

interface GitOptions {
  cwd?: string;
  stdio?: any;
  env?: NodeJS.ProcessEnv;
}

function parseArgs(argv: string[]): PublishOptions {
  const [mode, ...rest] = argv;
  if (mode !== 'production' && mode !== 'preview' && mode !== 'remove-preview') {
    throw new Error('Usage: publish-pages.ts <production|preview|remove-preview> [--pr N] [--source DIR]');
  }

  let pr: string | null = null;
  let source = 'dist';
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--pr') pr = rest[++i];
    else if (rest[i] === '--source') source = rest[++i];
    else throw new Error(`Unknown argument: ${rest[i]}`);
  }

  if (mode !== 'production') {
    if (!/^[1-9]\d*$/.test(pr || '')) throw new Error('--pr must be a positive pull request number');
  }

  return {mode, pr, source: path.resolve(source)};
}

function git(args: string[], options: GitOptions = {}): string {
  return execFileSync('git', args, {
    cwd: options.cwd,
    encoding: 'utf8',
    stdio: options.stdio || ['ignore', 'pipe', 'pipe'],
    env: options.env || process.env
  }).toString().trim();
}

function getRemoteBranchSha() {
  const output = git(['ls-remote', '--heads', 'origin', `refs/heads/${PAGES_BRANCH}`]);
  const line = output.split('\n').find(Boolean);
  return line ? (line.split(/\s+/)[0] ?? null) : null;
}

function fetchRemoteBranch() {
  git(['fetch', '--no-tags', 'origin', `+refs/heads/${PAGES_BRANCH}:refs/remotes/origin/${PAGES_BRANCH}`]);
  return git(['rev-parse', `refs/remotes/origin/${PAGES_BRANCH}`]);
}

async function addWorktree(target: string, baseSha: string | null): Promise<void> {
  if (baseSha) {
    git(['worktree', 'add', '--detach', target, baseSha]);
  } else {
    // Empty worktree for the first publish, when gh-pages does not exist yet.
    git(['worktree', 'add', '--no-checkout', '--detach', target, 'HEAD']);
    await mkdir(target, {recursive: true});
  }
}

async function removeWorktree(target: string): Promise<void> {
  try {
    git(['worktree', 'remove', '--force', target]);
  } catch {
    await rm(target, {recursive: true, force: true});
    try {
      git(['worktree', 'prune']);
    } catch {
      // Best effort cleanup only.
    }
  }
}

async function clearRoot(dir: string, keep: Set<string> = new Set()): Promise<void> {
  for (const entry of await readdir(dir)) {
    if (entry === '.git' || keep.has(entry)) continue;
    await rm(path.join(dir, entry), {recursive: true, force: true});
  }
}

// Copy regular files/directories only. Refuse symlinks and special files so an
// untrusted build artifact cannot link outside the published tree.
async function copyTree(source: string, destination: string): Promise<void> {
  const sourceStat = await lstat(source);
  if (!sourceStat.isDirectory() || sourceStat.isSymbolicLink()) {
    throw new Error(`Source is not a directory: ${source}`);
  }
  await mkdir(destination, {recursive: true});

  for (const entry of await readdir(source)) {
    if (entry === '.git') throw new Error('Refusing to publish a .git directory');
    const from = path.join(source, entry);
    const to = path.join(destination, entry);
    const stat = await lstat(from);
    if (stat.isSymbolicLink()) throw new Error(`Refusing to publish symlink: ${from}`);
    if (stat.isDirectory()) {
      await copyTree(from, to);
    } else if (stat.isFile()) {
      await writeFile(to, await readFile(from), {mode: stat.mode});
    } else {
      throw new Error(`Refusing to publish special file: ${from}`);
    }
  }
}

function validateCname(): string {
  const cname = (process.env.PAGES_CNAME || '').trim();
  if (cname && !/^[A-Za-z0-9.-]+$/.test(cname)) throw new Error(`Invalid PAGES_CNAME: ${cname}`);
  return cname;
}

async function applyMode(worktree: string, {mode, pr, source}: PublishOptions): Promise<void> {
  if (mode === 'production') {
    const sourceEntries = await readdir(source);
    if (sourceEntries.includes(PREVIEW_DIR)) {
      throw new Error(`Build output must not contain a top-level ${PREVIEW_DIR}/ directory`);
    }

    await clearRoot(worktree, new Set([PREVIEW_DIR]));
    await copyTree(source, worktree);

    const cname = validateCname();
    const cnameFile = path.join(worktree, 'CNAME');
    if (cname) await writeFile(cnameFile, `${cname}\n`);
    else await rm(cnameFile, {force: true});

    await writeFile(path.join(worktree, '.nojekyll'), '');
    return;
  }

  const previewRoot = path.join(worktree, PREVIEW_DIR);
  const target = path.join(previewRoot, `pr-${pr}`);

  if (mode === 'preview') {
    await rm(target, {recursive: true, force: true});
    await copyTree(source, target);
    await writeFile(path.join(worktree, '.nojekyll'), '');
    return;
  }

  await rm(target, {recursive: true, force: true});
  try {
    if ((await readdir(previewRoot)).length === 0) await rm(previewRoot, {recursive: true, force: true});
  } catch {
    // No preview directory left; nothing to do.
  }
}

function commitMessage({mode, pr}: Pick<PublishOptions, 'mode' | 'pr'>): string {
  const revision = (process.env.REVISION || '').trim().slice(0, 7);
  const suffix = revision ? ` (${revision})` : '';
  if (mode === 'production') return `Deploy production${suffix}`;
  if (mode === 'preview') return `Deploy PR #${pr} preview${suffix}`;
  return `Remove PR #${pr} preview`;
}

function commitAndPush(worktree: string, baseSha: string | null, message: string): boolean {
  git(['-C', worktree, 'add', '-A', '-f']);
  const tree = git(['-C', worktree, 'write-tree']);

  if (baseSha) {
    const baseTree = git(['rev-parse', `${baseSha}^{tree}`]);
    if (tree === baseTree) return false;
  }

  const identity = {
    GIT_AUTHOR_NAME: process.env.GIT_AUTHOR_NAME || 'github-actions[bot]',
    GIT_AUTHOR_EMAIL: process.env.GIT_AUTHOR_EMAIL || '41898282+github-actions[bot]@users.noreply.github.com',
    GIT_COMMITTER_NAME: process.env.GIT_COMMITTER_NAME || 'github-actions[bot]',
    GIT_COMMITTER_EMAIL: process.env.GIT_COMMITTER_EMAIL || '41898282+github-actions[bot]@users.noreply.github.com'
  };
  const commit = git(['-C', worktree, 'commit-tree', tree, '-m', message], {
    env: {...process.env, ...identity}
  });

  const lease = `--force-with-lease=refs/heads/${PAGES_BRANCH}:${baseSha || ''}`;
  try {
    git(['push', lease, 'origin', `${commit}:refs/heads/${PAGES_BRANCH}`], {
      stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch (error) {
    const gitError = error as Error & {stderr?: string; retryable?: boolean};
    const stderr = String(gitError.stderr || '');
    const rejected = /\[rejected\]|stale info|failed to push some refs/.test(stderr);
    if (rejected) gitError.retryable = true;
    throw gitError;
  }

  return true;
}

async function publishOnce({mode, pr, source}: PublishOptions): Promise<{changed: boolean; removedMissing: boolean}> {
  const remoteSha = getRemoteBranchSha();
  if (!remoteSha && mode === 'remove-preview') return {changed: false, removedMissing: true};

  const baseSha = remoteSha ? fetchRemoteBranch() : null;

  const parent = await mkdtemp(path.join(os.tmpdir(), 'inosc-pages-'));
  const worktree = path.join(parent, 'worktree');
  let added = false;

  try {
    await addWorktree(worktree, baseSha);
    added = true;

    await applyMode(worktree, {mode, pr, source});
    const changed = commitAndPush(worktree, baseSha, commitMessage({mode, pr}));
    return {changed, removedMissing: mode === 'remove-preview' && !baseSha};
  } finally {
    if (added) await removeWorktree(worktree);
    await rm(parent, {recursive: true, force: true});
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.mode !== 'remove-preview') {
    const stat = await lstat(options.source).catch(() => null);
    if (!stat?.isDirectory()) throw new Error(`Build output not found: ${options.source}`);
  }

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const result = await publishOnce(options);
      if (result.removedMissing) {
        console.log(`${PAGES_BRANCH} does not exist yet; nothing to remove.`);
      } else if (!result.changed) {
        console.log(`No changes for ${PAGES_BRANCH}.`);
      } else {
        console.log(`Published ${options.mode}${options.pr ? ` for PR #${options.pr}` : ''} to ${PAGES_BRANCH}.`);
      }
      return;
    } catch (error) {
      const retryable = (error as {retryable?: boolean}).retryable;
      if (retryable && attempt < MAX_ATTEMPTS) {
        console.log(`Push was rejected (attempt ${attempt}/${MAX_ATTEMPTS}); retrying with the latest ${PAGES_BRANCH}.`);
        continue;
      }
      throw error;
    }
  }
}

main().catch((error: unknown) => {
  const publishError = error as Error & {stderr?: string};
  const detail = publishError.stderr ? String(publishError.stderr).trim() : publishError.message;
  console.error(`Failed to publish to ${PAGES_BRANCH}: ${detail}`);
  process.exit(1);
});
