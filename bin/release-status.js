#!/usr/bin/env node
// Copyright IBM Corp. and LoopBack contributors 2026. All Rights Reserved.
// Node module: loopback-next
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

/**
 * Work out where an interrupted `npm run release` stopped, and say what to do
 * next.
 *
 * Usage:
 *
 *   npm run release:status
 *     Prints the state of the release and the next command to run. When that
 *     command is safe to run again (it never discards work and never rewrites
 *     history), offers to run it after a y/N prompt.
 *
 * The state is read from git and the npm registry each time; nothing is
 * stored between runs. The only change this script makes on its own is
 * `git fetch origin master`, to see whether `master` moved on GitHub.
 *
 * It never runs `git reset`, `git checkout -- .` or a force push. When one of
 * those is the right next step, it prints the command for a person to run.
 *
 * The script is written as small pure functions: `loadFacts()` gathers data,
 * `diagnose(facts)` turns it into advice, and `main()` prints and prompts.
 */
'use strict';

const path = require('node:path');
const readline = require('node:readline/promises');
const {exec, execFile, spawnSync} = require('node:child_process');
const {promisify} = require('node:util');
const {runMain} = require('./script-util');
const {loadPackages} = require('./sync-peer-deps');

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

/** Subject of the commit `lerna version` creates (see `lerna.json`). */
const RELEASE_COMMIT_SUBJECT = 'chore: publish release';

/** Subject of the commit `bin/sync-peer-deps.js` creates. */
const PEER_COMMIT_SUBJECT =
  'feat: update internal peer dependencies to latest major versions';

// -----------------------------------------------------------------------------
// Diagnosis (pure)
// -----------------------------------------------------------------------------

/**
 * Advice for one release state.
 *
 * @param state - Short name of the state, for tests and logs
 * @param summary - What happened, in a sentence or two
 * @param command - The next command to run, or undefined if none
 * @param safe - Whether `release:status` may offer to run `command` itself
 */
const advice = (state, summary, command, safe = false) => ({
  state,
  summary,
  command,
  safe,
});

/** `a, b, c and 7 more` for long lists. */
const summarizeList = (items, max = 3) =>
  items.length <= max
    ? items.join(', ')
    : `${items.slice(0, max).join(', ')} and ${items.length - max} more`;

const isReleaseCommit = commit => commit.subject === RELEASE_COMMIT_SUBJECT;
const isPeerCommit = commit => commit.subject === PEER_COMMIT_SUBJECT;

/**
 * Turn the facts about the repo into advice. The checks run in order and the
 * first that matches wins, so earlier checks are the more basic problems.
 *
 * @param facts - See `loadFacts()`
 */
const diagnose = facts => {
  const {branch, dirty, ahead, behind, headIsRelease, tagsAtHead} = facts;
  const unpushedTags = tagsAtHead.filter(t => !facts.remoteTags.has(t));
  const unpublished = facts.unpublished ?? [];

  if (branch !== 'master') {
    return advice(
      'wrong-branch',
      `You are on branch "${branch}". Releases are made from master.`,
      'git checkout master',
    );
  }

  if (dirty && headIsRelease && ahead.length === 0) {
    return advice(
      'publish-leftovers',
      '`lerna publish` left changes behind (usually a `gitHead` field ' +
        'added to package.json files). Check that is all they are, discard ' +
        'them, then run `npm run release:status` again.',
      'git diff   # then: git checkout -- .',
    );
  }

  if (dirty) {
    return advice(
      'dirty',
      'The working tree has uncommitted changes, and Lerna will not run ' +
        'with them. If they are left over from a failed `lerna version` or ' +
        '`lerna publish`, discard them. Otherwise commit or stash them.',
      'git status   # then: git checkout -- .   or   git stash',
    );
  }

  if (behind > 0 && ahead.length === 0) {
    return advice(
      'behind',
      `master is ${behind} commit(s) behind GitHub.`,
      'git pull --ff-only --tags',
      true,
    );
  }

  if (behind > 0 && ahead.some(isReleaseCommit)) {
    return advice(
      'diverged-after-version',
      'Someone pushed to master after `lerna version` created the release ' +
        'commit and tags locally. Sort this out by hand: the local tags ' +
        'point at a commit that will not be on master.',
      undefined,
    );
  }

  if (behind > 0) {
    return advice(
      'diverged-before-version',
      'Someone pushed to master after the peer dependency commit was made. ' +
        'Their commits may change which packages get a new major, so drop ' +
        'the local commit and start the release again.',
      'git reset --hard origin/master && git pull --tags && npm run release',
    );
  }

  if (ahead.length && ahead.every(isPeerCommit)) {
    return advice(
      'peers-committed',
      'The peer dependency commit is made but `lerna version` has not run ' +
        '(or did not finish). The commit is still valid.',
      'npm run release -- --from version',
      true,
    );
  }

  if (ahead.length && isReleaseCommit(ahead[0])) {
    return advice(
      'versioned-not-pushed',
      '`lerna version` created the release commit and tags but did not ' +
        'push them.',
      'git push --follow-tags origin master && ' +
        'npm run release -- --from publish',
      true,
    );
  }

  if (ahead.length) {
    return advice(
      'unknown-local-commits',
      `master has ${ahead.length} local commit(s) that are not part of a ` +
        'release. Push or drop them before releasing.',
      'git log origin/master..HEAD',
    );
  }

  if (headIsRelease && unpushedTags.length) {
    return advice(
      'tags-not-pushed',
      `The release commit is on GitHub but ${unpushedTags.length} tag(s) ` +
        'are not.',
      'git push --follow-tags origin master',
      true,
    );
  }

  if (headIsRelease && unpublished.length) {
    return advice(
      'partly-published',
      `${unpublished.length} package(s) from this release are not on the ` +
        `registry yet: ${summarizeList(unpublished)}. Publishing again ` +
        'skips the ones already there. If the Publish workflow is still ' +
        'running or waiting for approval on GitHub, let it finish instead; ' +
        'if it failed, re-run it there, or publish from here.',
      'npm run release -- --from publish',
      true,
    );
  }

  if (headIsRelease) {
    return advice(
      'released',
      'The latest release is committed, tagged, pushed and published.',
      undefined,
    );
  }

  return advice('idle', 'No release is in progress.', 'npm run release');
};

/** Human-readable report of the advice. */
const formatAdvice = ({summary, command, safe}) =>
  [
    `Release status: ${summary}`,
    command ? `Next step: ${command}` : undefined,
    command && !safe ? '(Run it yourself after checking it.)' : undefined,
  ]
    .filter(Boolean)
    .join('\n');

// -----------------------------------------------------------------------------
// Facts (side effects: git and npm)
// -----------------------------------------------------------------------------

const rootPath = path.resolve(__dirname, '..');

/** Run git and return trimmed stdout. */
const git = async (...args) =>
  (await execFileAsync('git', args, {cwd: rootPath})).stdout.trim();

const lines = text => text.split('\n').filter(Boolean);

/** Tag names like `@loopback/core@8.0.2` -> `{name, version}`. */
const parseTag = tag => {
  const at = tag.lastIndexOf('@');
  return {name: tag.slice(0, at), version: tag.slice(at + 1)};
};

/**
 * Map `fn` over `items`, at most `limit` at a time, keeping the order.
 * Used so we do not start 70 `npm view` processes at once.
 */
const mapLimit = async (items, limit, fn) =>
  items.length === 0
    ? []
    : [
        ...(await Promise.all(items.slice(0, limit).map(fn))),
        ...(await mapLimit(items.slice(limit), limit, fn)),
      ];

/** Whether `name@version` is on the registry npm is configured to use. */
async function isPublished({name, version}) {
  const spec = `${name}@${version}`;
  // `npm` is a shell script on Windows, so it has to run through a shell.
  // The spec comes from a git tag; refuse anything that is not a plain
  // package name and version before putting it on a command line.
  if (!/^[@\w./-]+$/.test(spec)) throw new Error(`Unexpected tag: ${spec}`);
  try {
    const {stdout} = await execAsync(`npm view ${spec} version`, {
      cwd: rootPath,
    });
    return stdout.trim() === version;
  } catch {
    return false;
  }
}

/**
 * Tags of the release at HEAD that are not on the registry yet. Lerna also
 * tags private packages (examples, fixtures), which are never published, so
 * those are left out.
 */
async function loadUnpublished(tagsAtHead) {
  const privateNames = new Set(
    (await loadPackages(rootPath)).filter(p => p.private).map(p => p.name),
  );
  const publicTags = tagsAtHead.filter(
    tag => !privateNames.has(parseTag(tag).name),
  );
  const published = await mapLimit(publicTags.map(parseTag), 8, isPublished);
  return publicTags.filter((_, i) => !published[i]);
}

/**
 * Gather everything `diagnose()` needs:
 *
 * - `branch`: current branch name
 * - `dirty`: whether there are uncommitted changes
 * - `ahead`: local commits not on `origin/master`, newest first, as `{subject}`
 * - `behind`: number of `origin/master` commits not in HEAD
 * - `headIsRelease`: whether HEAD is a `chore: publish release` commit
 * - `tagsAtHead`: tags pointing at HEAD
 * - `remoteTags`: Set of tag names on GitHub
 * - `unpublished`: tags at HEAD whose version is not on npm (only looked up
 *   when HEAD is a release commit that is already on GitHub)
 */
async function loadFacts() {
  await git('fetch', '--quiet', 'origin', 'master');

  const [branch, status, aheadLog, behind, headSubject, tags, remote] =
    await Promise.all([
      git('rev-parse', '--abbrev-ref', 'HEAD'),
      git('status', '--porcelain'),
      git('log', '--format=%s', 'origin/master..HEAD'),
      git('rev-list', '--count', 'HEAD..origin/master'),
      git('log', '-1', '--format=%s'),
      git('tag', '--points-at', 'HEAD'),
      git('ls-remote', '--tags', '--refs', 'origin'),
    ]);

  const ahead = lines(aheadLog).map(subject => ({subject}));
  const headIsRelease = headSubject === RELEASE_COMMIT_SUBJECT;
  const tagsAtHead = lines(tags);
  const remoteTags = new Set(
    lines(remote).map(line => line.split('refs/tags/')[1]),
  );

  const facts = {
    branch,
    dirty: status !== '',
    ahead,
    behind: Number(behind),
    headIsRelease,
    tagsAtHead,
    remoteTags,
  };

  const needsRegistry =
    headIsRelease && ahead.length === 0 && tagsAtHead.length > 0;
  return needsRegistry
    ? {...facts, unpublished: await loadUnpublished(tagsAtHead)}
    : facts;
}

// -----------------------------------------------------------------------------
// Entry point
// -----------------------------------------------------------------------------

async function confirm(question) {
  if (!process.stdin.isTTY) return false;
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await rl.question(`${question} [y/N] `);
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

/** Run a shell command line, showing its output. Returns its exit code. */
const runCommand = command =>
  spawnSync(command, {cwd: rootPath, stdio: 'inherit', shell: true}).status;

/**
 * Print the advice. With `{offerToRun: true}`, offer to run a safe next step.
 *
 * @returns true when there is nothing left to fix
 */
async function report({offerToRun}) {
  const result = diagnose(await loadFacts());
  console.log(formatAdvice(result));

  if (!(offerToRun && result.safe)) {
    return ['released', 'idle'].includes(result.state);
  }
  if (!(await confirm('Run the next step now?'))) return false;
  return runCommand(result.command) === 0;
}

async function main() {
  return report({offerToRun: true});
}

module.exports = {
  RELEASE_COMMIT_SUBJECT,
  PEER_COMMIT_SUBJECT,
  diagnose,
  formatAdvice,
  parseTag,
  report,
};

runMain(module, main);
