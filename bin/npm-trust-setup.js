#!/usr/bin/env node
// Copyright IBM Corp. and LoopBack contributors 2026. All Rights Reserved.
// Node module: loopback-next
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

/**
 * One-time setup: make every published package trust the `Publish` GitHub
 * Actions workflow (.github/workflows/publish.yml) for npm trusted publishing.
 *
 * Usage:
 *
 *   node bin/npm-trust-setup.js
 *     Print the `npm trust` command for every published package. Changes
 *     nothing.
 *
 *   node bin/npm-trust-setup.js --run [--dry-run]
 *     Run those commands one by one. Needs npm 11.15.0 or later, an npm
 *     account with 2FA and write access to the packages. npm asks for 2FA on
 *     the first package; choose to skip 2FA for 5 minutes on the npm website
 *     and the rest go through. With `--dry-run`, npm reports what it would
 *     change without changing it.
 *
 * Run it shortly before the first release published by the workflow: npm
 * expires a trust configuration that has not been used to publish within two
 * days. A package that has never been published cannot be trusted yet; publish
 * its first version by hand, then run this script for it.
 */
'use strict';

const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {setTimeout: sleep} = require('node:timers/promises');
const semver = require('semver');
const {runMain} = require('./script-util');
const {loadPackages} = require('./sync-peer-deps');

/** What every package should trust. Must match publish.yml exactly. */
const TRUST = {
  repository: 'loopbackio/loopback-next',
  file: 'publish.yml',
  environment: 'npm-publish',
};

/** npm needs a pause between calls to avoid rate limiting. */
const PAUSE_MS = 2000;

const MIN_NPM_VERSION = '11.15.0';

// -----------------------------------------------------------------------------
// Pure helpers
// -----------------------------------------------------------------------------

/** The `npm trust` arguments for one package. */
const trustArgs = (name, {dryRun}) => [
  'trust',
  'github',
  name,
  '--repository',
  TRUST.repository,
  '--file',
  TRUST.file,
  '--environment',
  TRUST.environment,
  '--allow-publish',
  '--yes',
  ...(dryRun ? ['--dry-run'] : []),
];

const formatCommand = args => `npm ${args.join(' ')}`;

const publishedNames = packages =>
  packages
    .filter(pkg => !pkg.private)
    .map(pkg => pkg.name)
    .sort();

// -----------------------------------------------------------------------------
// Side effects
// -----------------------------------------------------------------------------

const rootPath = path.resolve(__dirname, '..');

/** Run npm with its output shown. `npm` needs a shell on Windows. */
const runNpm = args =>
  spawnSync(formatCommand(args), {cwd: rootPath, stdio: 'inherit', shell: true})
    .status;

const npmVersion = () =>
  spawnSync('npm --version', {
    cwd: rootPath,
    shell: true,
    encoding: 'utf8',
  }).stdout.trim();

/**
 * Run `npm trust` for each package in turn, pausing between them.
 *
 * @returns Names of the packages npm reported a failure for
 */
const trustAll = async (names, options) =>
  names.reduce(async (failedSoFar, name, i) => {
    const failed = await failedSoFar;
    if (i > 0) await sleep(PAUSE_MS);
    console.log(`\n[${i + 1}/${names.length}] ${name}`);
    return runNpm(trustArgs(name, options)) === 0 ? failed : [...failed, name];
  }, Promise.resolve([]));

async function main(argv = process.argv.slice(2)) {
  const options = {dryRun: argv.includes('--dry-run')};
  const names = publishedNames(await loadPackages(rootPath));

  if (!argv.includes('--run')) {
    console.log(
      names.map(name => formatCommand(trustArgs(name, options))).join('\n'),
    );
    return;
  }

  const version = npmVersion();
  if (!semver.valid(version) || semver.lt(version, MIN_NPM_VERSION)) {
    console.error(
      `npm ${MIN_NPM_VERSION} or later is needed, found ${version}. ` +
        'Run: npm install --global npm@latest',
    );
    return false;
  }

  const failed = await trustAll(names, options);
  console.log(
    failed.length
      ? `\nFailed for ${failed.length} package(s): ${failed.join(', ')}`
      : `\nDone: ${names.length} package(s).`,
  );
  return failed.length === 0;
}

module.exports = {TRUST, trustArgs, publishedNames, main};

runMain(module, main);
