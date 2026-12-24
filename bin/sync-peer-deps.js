#!/usr/bin/env node
// Copyright IBM Corp. and LoopBack contributors 2026. All Rights Reserved.
// Node module: loopback-next
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

/**
 * Keep the internal (`@loopback/*`) peerDependencies of published packages on
 * the latest major version of the package they point to.
 *
 * Lerna never touches peerDependencies when it bumps versions, because moving
 * a peer range to a new major is usually a breaking change for the dependent
 * package. This script does that work for us. Breaking moves are committed
 * with a `BREAKING CHANGE` footer so that `lerna version` gives every affected
 * package a major bump; corrections of ranges that were wrong from the start
 * are committed as plain fixes (see `classifyUpdate`).
 *
 * Usage:
 *
 *   node bin/sync-peer-deps.js check
 *     For CI. Fails when a peer range is behind the current version of the
 *     package in this repo, e.g. `"@loopback/core": "^7.0.0"` while
 *     `@loopback/core` is at 8.0.2. Writes nothing.
 *
 *   node bin/sync-peer-deps.js fix [--dry-run]
 *     Moves the peer ranges `check` reports to the current major, and commits
 *     the result: corrections as a `fix:` commit, real breaking changes as a
 *     separate commit with a `BREAKING CHANGE` footer. Safe to run and merge
 *     at any time. Needs the release tags (`git fetch --tags`).
 *
 *   node bin/sync-peer-deps.js release [--dry-run]
 *     For `npm run release`, right before `lerna version`. Predicts which
 *     packages the release will bump to a new major (with the same
 *     conventional-commits rules Lerna uses), moves the peer ranges that point
 *     at them to that *next* major, and commits the result. Only run it as
 *     part of a release: its peer ranges point at versions that exist only
 *     once `lerna version` has run, so `check` fails on them until then.
 *
 *   `--dry-run` prints the planned changes without writing or committing.
 *
 * Peer ranges always move to the new major only (`^8.0.0`); they are never
 * widened to accept two majors (`^7.0.0 || ^8.0.0`).
 *
 * The script is written as small pure functions (data in, data out). All
 * reading from disk and git, writing and committing happen in `main()` and the
 * few `load*` / `write*` / `commit*` functions near the bottom.
 */
'use strict';

const path = require('node:path');
const {execFileSync} = require('node:child_process');
const semver = require('semver');
const pkgJson = require('@npmcli/package-json');
const mapWorkspaces = require('@npmcli/map-workspaces');
const {runMain} = require('./script-util');

/**
 * Load a package from Lerna's own dependencies. Lerna does not export the code
 * it uses to pick versions, so we call the same libraries ourselves. Loading
 * Lerna's copies (instead of declaring our own) keeps our predictions in step
 * with Lerna whenever Lerna upgrades them.
 */
const requireFromLerna = name =>
  require(require.resolve(name, {paths: [require.resolve('lerna')]}));

const conventionalRecommendedBump = requireFromLerna(
  'conventional-recommended-bump',
);
const createAngularPreset = requireFromLerna('conventional-changelog-angular');

// -----------------------------------------------------------------------------
// Versions and ranges (pure)
// -----------------------------------------------------------------------------

/**
 * The version a breaking change takes a package to.
 *
 * This mirrors Lerna: a `0.x` package gets a minor bump for a breaking change
 * (0.13.2 -> 0.14.0), everything else gets a major bump (8.0.2 -> 9.0.0).
 */
const nextBreakingVersion = version =>
  semver.major(version) === 0
    ? semver.inc(version, 'minor')
    : semver.inc(version, 'major');

/**
 * The peer range a dependent should use for a package at `version`:
 * `^8.0.0` for 8.x, `^0.14.0` for 0.14.x.
 */
const peerRangeFor = version =>
  semver.major(version) === 0
    ? `^0.${semver.minor(version)}.0`
    : `^${semver.major(version)}.0.0`;

/**
 * A peer range is out of date when it accepts any version outside the line
 * of `targetVersion`, e.g. `^7.0.0` (or `^7.0.0 || ^8.0.0`) for 8.0.2.
 * Ranges inside the line, such as `^8.0.1`, are left alone.
 */
const isPeerRangeOutdated = (range, targetVersion) =>
  !semver.subset(range, peerRangeFor(targetVersion));

// -----------------------------------------------------------------------------
// Planning (pure)
// -----------------------------------------------------------------------------

/**
 * Packages that are published to npm. Private packages (examples, fixtures,
 * benchmarks, acceptance tests) are never installed by users, so their peers
 * do not matter.
 */
const publicPackages = packages => packages.filter(pkg => !pkg.private);

/**
 * The version each package will have after the release: the next breaking
 * version for packages in `breaking`, the current version for the rest.
 *
 * @param packages - All workspace packages
 * @param breaking - Set of names of packages that get a breaking bump
 * @returns Map of package name -> version
 */
const targetVersions = (packages, breaking) =>
  new Map(
    packages.map(pkg => [
      pkg.name,
      breaking.has(pkg.name) ? nextBreakingVersion(pkg.version) : pkg.version,
    ]),
  );

/**
 * The peer range changes one package needs, given the target versions.
 *
 * @returns Array of `{pkg, dep, from, to}`, empty if nothing needs to change
 */
const peerUpdatesFor = (pkg, targets) =>
  Object.entries(pkg.peerDependencies ?? {})
    .filter(([dep]) => targets.has(dep))
    .filter(([dep, range]) => isPeerRangeOutdated(range, targets.get(dep)))
    .map(([dep, range]) => ({
      pkg: pkg.name,
      dep,
      from: range,
      to: peerRangeFor(targets.get(dep)),
    }));

/** The peer range changes all published packages need. */
const peerUpdates = (packages, targets) =>
  publicPackages(packages).flatMap(pkg => peerUpdatesFor(pkg, targets));

/**
 * Work out every peer change a release needs.
 *
 * Moving a package's peer to a new major is itself breaking, so that package
 * gets a major bump too, and the packages that list *it* as a peer then need
 * updating as well (e.g. core -> authentication -> authentication-jwt). We
 * repeat until no new package becomes breaking.
 *
 * @param packages - All workspace packages
 * @param breaking - Set of names of packages already known to be breaking
 * @returns `{breaking, targets, updates}` once nothing changes any more
 */
const planRelease = (packages, breaking) => {
  const targets = targetVersions(packages, breaking);
  const updates = peerUpdates(packages, targets);
  const nextBreaking = new Set([...breaking, ...updates.map(u => u.pkg)]);

  return nextBreaking.size === breaking.size
    ? {breaking, targets, updates}
    : planRelease(packages, nextBreaking);
};

/**
 * Peer ranges that are behind the versions already in this repo. Used by
 * `check` and `fix`: no prediction of the next release, no follow-on changes.
 */
const planCheck = packages =>
  peerUpdates(packages, targetVersions(packages, new Set()));

/**
 * The first version of the release line `version` belongs to: `8.0.0` for
 * 8.0.2, `0.14.0` for 0.14.3. Its tag (`<name>@<line start>`) marks the
 * release that started the line.
 */
const releaseLineStart = version =>
  semver.minVersion(peerRangeFor(version)).version;

/**
 * Is moving this peer range a correction rather than a breaking change?
 *
 * It is a correction when the dependent's current release line was released
 * together with, or after, the peer's current major: the dependent was built
 * and tested against the new major all along, and the old range was simply
 * never updated (for example `@loopback/rest@16`, released with
 * `@loopback/core@8`, still asking for `@loopback/core ^7`). Users cannot be
 * relying on the old range, because installing the matching versions of both
 * fails with a peer conflict.
 *
 * Otherwise the dependent's line predates the peer's major, users may be on the
 * old combination, and moving the range is a breaking change.
 *
 * @param lines - `{pkgLine, depLine, depLineIsAncestor}`: the commits that
 *   started both release lines (undefined when a tag is missing), and whether
 *   the peer's line start is an ancestor of the dependent's
 */
const classifyUpdate = ({pkgLine, depLine, depLineIsAncestor}) =>
  pkgLine !== undefined &&
  depLine !== undefined &&
  (pkgLine === depLine || depLineIsAncestor)
    ? 'correction'
    : 'breaking';

/**
 * Split updates into the commits to make: corrections first, then breaking
 * changes. Groups without updates are left out.
 *
 * @param kinds - The kind of each update, in the same order
 */
const groupByKind = (updates, kinds) =>
  ['correction', 'breaking']
    .map(kind => ({kind, updates: updates.filter((_, i) => kinds[i] === kind)}))
    .filter(group => group.updates.length > 0);

// -----------------------------------------------------------------------------
// Formatting (pure)
// -----------------------------------------------------------------------------

const formatUpdate = ({pkg, dep, from, to}) =>
  `${pkg}: ${dep} ${from} -> ${to}`;

const formatUpdates = updates => updates.map(formatUpdate).join('\n');

const bulletList = updates => formatUpdates(updates).replace(/^/gm, '- ');

/**
 * The commit message for a group of updates, as paragraphs.
 *
 * For breaking changes, `lerna version` reads the `BREAKING CHANGE` footer and
 * gives a major bump to every package whose files the commit touches. The
 * Angular preset Lerna uses does not understand `feat!:`, so the footer is
 * what makes it a breaking change.
 *
 * Keep each line under commitlint's 100-character limit.
 */
const commitMessage = ({kind, updates}) =>
  kind === 'correction'
    ? [
        'fix: correct internal peer dependency ranges',
        'These packages were released together with, or after, the major\n' +
          'version their peer range points at, but the range was never\n' +
          'updated, so installing matching versions fails with a peer\n' +
          'conflict:',
        bulletList(updates),
      ]
    : [
        'feat: update internal peer dependencies to latest major versions',
        bulletList(updates),
        'BREAKING CHANGE: the peer dependencies listed above now require\n' +
          'the latest major version of these packages.',
      ];

/** Group updates by package so each package.json is written once. */
const groupByPackage = updates =>
  updates.reduce(
    (groups, update) => ({
      ...groups,
      [update.pkg]: [...(groups[update.pkg] ?? []), update],
    }),
    {},
  );

// -----------------------------------------------------------------------------
// Side effects: reading, writing, git
// -----------------------------------------------------------------------------

/**
 * Load every workspace package as plain data:
 * `{name, version, private, location, peerDependencies}`.
 */
async function loadPackages(rootPath) {
  const {content: rootPkg} = await pkgJson.load(rootPath);
  const workspaces = await mapWorkspaces({cwd: rootPath, pkg: rootPkg});

  return Promise.all(
    Array.from(workspaces.values(), async location => {
      const {content} = await pkgJson.load(location);
      return {
        name: content.name,
        version: content.version,
        private: !!content.private,
        location,
        peerDependencies: content.peerDependencies,
      };
    }),
  );
}

/**
 * Ask conventional-recommended-bump, exactly as `lerna version
 * --conventional-commits` does, whether the commits since this package's last
 * release tag (`<name>@<version>`) call for a major bump.
 */
async function isBreakingRelease(pkg, presetConfig) {
  const options = {
    path: pkg.location,
    lernaPackage: pkg.name,
    config: presetConfig,
  };
  return new Promise((resolve, reject) =>
    conventionalRecommendedBump(options, (err, data) =>
      err ? reject(err) : resolve(data.releaseType === 'major'),
    ),
  );
}

/**
 * Names of the published packages the next release will bump to a new major,
 * based on the commits since each package's last release.
 */
async function loadBreakingPackages(packages) {
  const presetConfig = await createAngularPreset();
  const candidates = publicPackages(packages);
  const results = await Promise.all(
    candidates.map(pkg => isBreakingRelease(pkg, presetConfig)),
  );
  return new Set(candidates.filter((_, i) => results[i]).map(pkg => pkg.name));
}

/** Run git in the repo and return trimmed stdout. */
const gitOutput = (rootPath, args) =>
  execFileSync('git', args, {cwd: rootPath, encoding: 'utf8'}).trim();

/** Commit a tag points at, or undefined if there is no such tag. */
const tagCommit = (rootPath, tag) => {
  try {
    return gitOutput(rootPath, ['rev-list', '-n', '1', `refs/tags/${tag}`]);
  } catch {
    return undefined;
  }
};

const isAncestor = (rootPath, ancestor, commit) => {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', ancestor, commit], {
      cwd: rootPath,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
};

/**
 * Classify each update as a correction or a breaking change, using the
 * release tags that started the current release line of both packages.
 */
function loadKinds(rootPath, packages, updates) {
  const versions = new Map(packages.map(pkg => [pkg.name, pkg.version]));
  const lineCommit = name =>
    tagCommit(rootPath, `${name}@${releaseLineStart(versions.get(name))}`);

  return updates.map(({pkg, dep}) => {
    const pkgLine = lineCommit(pkg);
    const depLine = lineCommit(dep);
    return classifyUpdate({
      pkgLine,
      depLine,
      depLineIsAncestor:
        pkgLine !== undefined &&
        depLine !== undefined &&
        isAncestor(rootPath, depLine, pkgLine),
    });
  });
}

/**
 * Write the new peer ranges into each affected package.json.
 *
 * @returns Paths of the files written
 */
async function writeUpdates(packages, updates) {
  const locations = new Map(packages.map(pkg => [pkg.name, pkg.location]));

  return Promise.all(
    Object.entries(groupByPackage(updates)).map(async ([name, changes]) => {
      const manifest = await pkgJson.load(locations.get(name));
      const peers = changes.reduce(
        (acc, {dep, to}) => ({...acc, [dep]: to}),
        manifest.content.peerDependencies,
      );
      manifest.update({peerDependencies: peers});
      await manifest.save();
      return path.join(locations.get(name), 'package.json');
    }),
  );
}

/** Commit the written files, signed off for DCO. */
function commitGroup(rootPath, files, group) {
  const git = args =>
    execFileSync('git', args, {cwd: rootPath, stdio: 'inherit'});
  git(['add', '--', ...files]);
  git([
    'commit',
    '--signoff',
    ...commitMessage(group).flatMap(paragraph => ['-m', paragraph]),
  ]);
}

// -----------------------------------------------------------------------------
// Entry point
// -----------------------------------------------------------------------------

const USAGE =
  'Usage: node bin/sync-peer-deps.js <check|fix|release> [--dry-run]';

/** `check`: report peers behind the current versions; fail if any. */
async function check(packages) {
  const outdated = planCheck(packages);
  if (outdated.length) {
    console.error(
      'These peer dependencies are behind the latest major version:\n%s\n\n' +
        'Run `node bin/sync-peer-deps.js fix` to update and commit them.',
      formatUpdates(outdated),
    );
  }
  // `runMain` exits with code 1 when `main` returns false.
  return outdated.length === 0;
}

/**
 * `fix`: move peers that are behind the current versions, split into
 * corrections and breaking changes.
 */
async function fix(rootPath, packages) {
  const updates = planCheck(packages);
  return groupByKind(updates, loadKinds(rootPath, packages, updates));
}

/**
 * `release`: also move peers for the majors the next release will make.
 * These always point at a major that is new in this release, so they are
 * always breaking.
 */
async function release(rootPath, packages) {
  const breaking = await loadBreakingPackages(packages);
  const {updates} = planRelease(packages, breaking);
  return groupByKind(
    updates,
    updates.map(() => 'breaking'),
  );
}

const GROUP_TITLES = {
  correction: 'Corrections (plain fix, no major bump)',
  breaking: 'Breaking changes (major bump)',
};

/** Print, write and commit the groups of updates a mode planned, in order. */
async function applyGroups(rootPath, packages, groups, {dryRun}) {
  if (!groups.length) {
    console.log('Internal peer dependencies are up to date.');
    return;
  }
  groups.forEach(group =>
    console.log(
      '%s:\n%s\n',
      GROUP_TITLES[group.kind],
      formatUpdates(group.updates),
    ),
  );
  if (dryRun) return;

  // One group at a time: a package can appear in both groups, and each commit
  // must contain only its own group's changes.
  await groups.reduce(async (previous, group) => {
    await previous;
    const files = await writeUpdates(packages, group.updates);
    commitGroup(rootPath, files, group);
  }, Promise.resolve());
}

async function main(argv = process.argv.slice(2)) {
  const [mode] = argv.filter(arg => !arg.startsWith('--'));
  const dryRun = argv.includes('--dry-run');
  const planners = {fix, release};

  if (mode !== 'check' && !(mode in planners)) {
    console.error(USAGE);
    return false;
  }

  const rootPath = path.resolve(__dirname, '..');
  const packages = await loadPackages(rootPath);

  return mode === 'check'
    ? check(packages)
    : applyGroups(
        rootPath,
        packages,
        await planners[mode](rootPath, packages),
        {
          dryRun,
        },
      );
}

module.exports = {
  loadPackages,
  nextBreakingVersion,
  peerRangeFor,
  isPeerRangeOutdated,
  targetVersions,
  peerUpdatesFor,
  planRelease,
  planCheck,
  releaseLineStart,
  classifyUpdate,
  groupByKind,
  commitMessage,
  main,
};

runMain(module, main);
