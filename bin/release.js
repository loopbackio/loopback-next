#!/usr/bin/env node
// Copyright IBM Corp. and LoopBack contributors 2026. All Rights Reserved.
// Node module: loopback-next
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

/**
 * Run the release of the monorepo as a series of clearly marked stages.
 *
 * Usage:
 *
 *   npm run release
 *     Run every stage in order.
 *
 *   npm run release -- --from <stage>
 *     Start at a later stage, e.g. after fixing whatever stopped an earlier
 *     run. `npm run release:status` tells you which stage to start from.
 *
 *   npm run release -- --until <stage>
 *     Stop after a stage. `--until version` leaves publishing to the
 *     `Publish` GitHub Actions workflow (.github/workflows/publish.yml),
 *     which starts when the release commit reaches master.
 *
 *   `--from` and `--until` can be combined.
 *
 * Each stage is also an npm script of its own (see the `STAGES` table), so it
 * can be run by hand. When a stage fails, the runner stops and prints the
 * advice of `npm run release:status`.
 */
'use strict';

const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {runMain} = require('./script-util');
const {report} = require('./release-status');

/**
 * The stages of a release, in order. `script` is the npm script that runs it.
 * To add, remove or reorder a stage, edit this table (and the `release:*`
 * scripts in the root package.json).
 */
const STAGES = [
  {
    name: 'check',
    script: 'release:check',
    title: 'Clean install, build, test and lint',
  },
  {
    name: 'peers',
    script: 'release:peers',
    title: 'Update internal peer dependencies for new majors',
  },
  {
    name: 'version',
    script: 'release:version',
    title: 'Bump versions, commit, tag and push (lerna version)',
  },
  {
    name: 'publish',
    script: 'release:publish',
    title: 'Publish the tagged versions to npm (lerna publish)',
  },
];

// -----------------------------------------------------------------------------
// Pure helpers
// -----------------------------------------------------------------------------

const stageIndex = (stages, name) => stages.findIndex(s => s.name === name);

/**
 * The stages from `from` to `until`, both included. Either may be left
 * undefined to mean the first or the last stage.
 */
const selectStages = (stages, {from, until}) =>
  stages.slice(
    from === undefined ? 0 : stageIndex(stages, from),
    until === undefined ? stages.length : stageIndex(stages, until) + 1,
  );

/** Value of `--<name> <value>` or `--<name>=<value>` in argv, if any. */
const parseOption = (argv, name) => {
  const flag = `--${name}`;
  const i = argv.findIndex(arg => arg === flag || arg.startsWith(`${flag}=`));
  if (i === -1) return undefined;
  return argv[i].includes('=') ? argv[i].split('=')[1] : argv[i + 1];
};

/** Error message for bad `--from` / `--until` values, or undefined. */
const validateRange = (stages, {from, until}) => {
  const names = stages.map(s => s.name);
  const unknown = [from, until].filter(
    name => name !== undefined && !names.includes(name),
  );
  if (unknown.length) {
    return `Unknown stage "${unknown[0]}". Stages: ${names.join(', ')}`;
  }
  if (selectStages(stages, {from, until}).length === 0) {
    return `--from ${from} comes after --until ${until}`;
  }
  return undefined;
};

/** `12345` ms -> `12s`, `754321` ms -> `12m 34s`. */
const formatDuration = ms => {
  const seconds = Math.round(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
};

/** Position of a stage in the whole release, e.g. `[2/4]`. */
const position = stage => `[${STAGES.indexOf(stage) + 1}/${STAGES.length}]`;

const RULE = '='.repeat(72);

const startBanner = stage =>
  `\n${RULE}\n▶ ${position(stage)} ${stage.name}: ${stage.title}\n` +
  `  (npm run ${stage.script})\n${RULE}\n`;

const endBanner = (stage, ms) =>
  `\n✓ ${position(stage)} ${stage.name} done in ${formatDuration(ms)}\n`;

const failBanner = (stage, ms, code) =>
  `\n${RULE}\n✗ ${position(stage)} ${stage.name} failed after ` +
  `${formatDuration(ms)} (exit code ${code})\n${RULE}\n`;

// -----------------------------------------------------------------------------
// Side effects
// -----------------------------------------------------------------------------

const rootPath = path.resolve(__dirname, '..');

/** Run one stage's npm script with its output shown. Returns the exit code. */
function runStage(stage) {
  // A single command line, because `npm` needs a shell on Windows.
  const {status} = spawnSync(`npm run ${stage.script}`, {
    cwd: rootPath,
    stdio: 'inherit',
    shell: true,
  });
  return status ?? 1;
}

/**
 * Run the stages one after another, stopping at the first failure.
 *
 * @returns The failed stage and its exit code, or undefined if all passed
 */
function runStages(stages) {
  const [stage, ...rest] = stages;
  if (stage === undefined) return undefined;

  console.log(startBanner(stage));
  const started = Date.now();
  const code = runStage(stage);
  const elapsed = Date.now() - started;

  if (code !== 0) {
    console.error(failBanner(stage, elapsed, code));
    return {stage, code};
  }
  console.log(endBanner(stage, elapsed));
  return runStages(rest);
}

async function main(argv = process.argv.slice(2)) {
  const range = {
    from: parseOption(argv, 'from'),
    until: parseOption(argv, 'until'),
  };
  const error = validateRange(STAGES, range);
  if (error) {
    console.error(error);
    return false;
  }

  const started = Date.now();
  const failure = runStages(selectStages(STAGES, range));

  if (failure) {
    // Explain where things stand; never act on it automatically here.
    await report({offerToRun: false}).catch(err =>
      console.error('Could not work out the release status: %s', err.message),
    );
    return {exitCode: failure.code};
  }

  const done =
    range.until === undefined ? 'Release' : `Stages up to ${range.until}`;
  console.log(`✓ ${done} finished in ${formatDuration(Date.now() - started)}`);
  return true;
}

module.exports = {
  STAGES,
  selectStages,
  parseOption,
  validateRange,
  formatDuration,
  main,
};

runMain(module, main);
