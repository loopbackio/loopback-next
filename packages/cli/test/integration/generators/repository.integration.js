// Copyright IBM Corp. and LoopBack contributors 2018,2020. All Rights Reserved.
// Node module: @loopback/cli
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

'use strict';

const path = require('path');
const fs = require('fs');
const {expect, TestSandbox} = require('@loopback/testlab');
const assert = require('yeoman-assert');
const {SANDBOX_FILES} = require('../../fixtures/repository');
const testUtils = require('../../test-utils');

const sandbox = new TestSandbox(path.resolve(__dirname, '../.sandbox'));
const generator = path.join(__dirname, '../../../generators/repository');

describe('lb4 repository', /** @this {Mocha.Suite} */ function () {
  this.timeout(30000);

  beforeEach('reset sandbox', async () => {
    await sandbox.reset();
  });

  // special cases regardless of the repository type
  describe('generate repositories on special conditions', () => {
    it('generates multiple crud repositories', async () => {
      const multiItemPrompt = {
        dataSourceClass: 'DbmemDatasource',
        modelNameList: ['MultiWord', 'DefaultModel'],
        repositoryBaseClass: 'DefaultCrudRepository',
      };

      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withPrompts(multiItemPrompt);

      const expectedMultiWordFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'multi-word.repository.ts',
      );
      const expectedDefaultModelFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'default-model.repository.ts',
      );

      assert.file(expectedMultiWordFile);
      assert.file(expectedDefaultModelFile);

      assert.fileContent(
        expectedMultiWordFile,
        /export class MultiWordRepository extends DefaultCrudRepository</,
      );
      assert.fileContent(
        expectedMultiWordFile,
        /typeof MultiWord.prototype.pk/,
      );

      assert.fileContent(
        expectedDefaultModelFile,
        /export class DefaultModelRepository extends DefaultCrudRepository\</,
      );
      assert.fileContent(
        expectedDefaultModelFile,
        /typeof DefaultModel.prototype.id/,
      );

      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/multi-word.repository';/,
      );
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/default-model.repository';/,
      );
    });

    it('generates a multi-word crud repository', async () => {
      const multiItemPrompt = {
        dataSourceClass: 'DbmemDatasource',
        modelNameList: ['MultiWord'],
        repositoryBaseClass: 'DefaultCrudRepository',
      };

      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withPrompts(multiItemPrompt);

      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'multi-word.repository.ts',
      );

      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class MultiWordRepository extends DefaultCrudRepository</,
      );
      assert.fileContent(expectedFile, /typeof MultiWord.prototype.pk/);
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/multi-word.repository';/,
      );
    });

    it('generates a custom name repository', async () => {
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withArguments(
          'myrepo --datasource dbmem --model MultiWord --repositoryBaseClass DefaultCrudRepository ',
        );
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'myrepo.repository.ts',
      );

      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class MyrepoRepository extends DefaultCrudRepository</,
      );
      assert.fileContent(expectedFile, /typeof MultiWord.prototype.pk/);
      assert.file(INDEX_FILE);
      assert.fileContent(INDEX_FILE, /export \* from '.\/myrepo.repository';/);
    });

    it('generates a crud repository from a config file', async () => {
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withArguments(
          '--config myconfig.json --repositoryBaseClass DefaultCrudRepository',
        );
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'decorator-defined.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class DecoratorDefinedRepository extends DefaultCrudRepository\</,
      );
      assert.fileContent(
        expectedFile,
        /typeof DecoratorDefined.prototype.thePK/,
      );
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/decorator-defined.repository';/,
      );
    });

    it('generates a repository asking for the ID name', async () => {
      const multiItemPrompt = {
        dataSourceClass: 'DbmemDatasource',
        modelNameList: ['InvalidId'],
        propertyName: 'myid',
        repositoryBaseClass: 'DefaultCrudRepository',
      };

      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withPrompts(multiItemPrompt);

      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'invalid-id.repository.ts',
      );

      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class InvalidIdRepository extends DefaultCrudRepository</,
      );
      assert.fileContent(expectedFile, /typeof InvalidId.prototype.myid/);
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/invalid-id.repository';/,
      );
    });

    it('generates a repository for a model matching the datasource', async () => {
      const files = SANDBOX_FILES.map(file => {
        if (
          file.path === 'src/models' &&
          file.file === 'default-model.model.ts'
        ) {
          return {
            ...file,
            content: `${file.content}\n// datasource: dbmem\n`,
          };
        }
        return file;
      });

      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: files,
          }),
        )
        .withArguments(
          '--all --datasource dbmem --model DefaultModel --repositoryBaseClass DefaultCrudRepository',
        );

      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'default-model.repository.ts',
      );

      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class DefaultModelRepository extends DefaultCrudRepository</,
      );
    });
    it('does not generate a repository for a model matching a different datasource', async () => {
      const files = SANDBOX_FILES.map(file => {
        if (
          file.path === 'src/models' &&
          file.file === 'default-model.model.ts'
        ) {
          return {
            ...file,
            content: `${file.content}\n// datasource: restdb\n`,
          };
        }
        return file;
      });

      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: files,
          }),
        )
        .withArguments(
          '--all --datasource dbmem --model DefaultModel --repositoryBaseClass DefaultCrudRepository',
        )
        .toPromise()
        .catch(error => {
          assert.match(error.message, /No models found/);
        });

      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'default-model.repository.ts',
      );

      assert.equal(fs.existsSync(expectedFile), false);
    });
  });

  describe('all invalid parameters and usage', () => {
    it('does not run with an invalid model name', async () => {
      const basicPrompt = {
        dataSourceClass: 'DbmemDatasource',
        repositoryBaseClass: 'DefaultCrudRepository',
      };
      return expect(
        testUtils
          .executeGenerator(generator)
          .inDir(sandbox.path, () =>
            testUtils.givenLBProject(sandbox.path, {
              additionalFiles: SANDBOX_FILES,
            }),
          )
          .withPrompts(basicPrompt)
          .withArguments(' --model InvalidModel'),
      ).to.be.rejectedWith(/No models found/);
    });

    it("does not run when user doesn't select a model", async () => {
      const basicPrompt = {
        dataSourceClass: 'DbmemDatasource',
        modelNameList: null,
        repositoryBaseClass: 'DefaultCrudRepository',
      };
      return expect(
        testUtils
          .executeGenerator(generator)
          .inDir(sandbox.path, () =>
            testUtils.givenLBProject(sandbox.path, {
              additionalFiles: SANDBOX_FILES,
            }),
          )
          .withPrompts(basicPrompt),
      ).to.be.rejectedWith(/You did not select a valid model/);
    });

    it('does not run with empty datasource list', async () => {
      return expect(
        testUtils
          .executeGenerator(generator)
          .inDir(sandbox.path, () => testUtils.givenLBProject(sandbox.path)),
      ).to.be.rejectedWith(/No datasources found/);
    });
  });

  describe('valid generation of crud repositories', () => {
    it('generates a crud repository from default model', async () => {
      const basicPrompt = {
        dataSourceClass: 'DbmemDatasource',
        repositoryBaseClass: 'DefaultCrudRepository',
      };
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withPrompts(basicPrompt)
        .withArguments(' --model DefaultModel');
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'default-model.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class DefaultModelRepository extends DefaultCrudRepository\</,
      );
      assert.fileContent(expectedFile, /typeof DefaultModel.prototype.id/);
      assert.fileContent(expectedFile, /DefaultModelRelations/);
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/default-model.repository';/,
      );
    });

    it('generates a crud repository from numbered model file name', async () => {
      const basicPrompt = {
        dataSourceClass: 'DbmemDatasource',
        repositoryBaseClass: 'DefaultCrudRepository',
      };
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withPrompts(basicPrompt)
        .withArguments(' --model Model1NameWithNum1');
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'model-1-name-with-num1.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class Model1NameWithNum1Repository extends DefaultCrudRepository\</,
      );
      assert.fileContent(
        expectedFile,
        /typeof Model1NameWithNum1.prototype.id/,
      );
      assert.fileContent(expectedFile, /Model1NameWithNum1Relations/);
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/model-1-name-with-num1.repository';/,
      );
    });

    it('allows other connectors', async () => {
      const files = SANDBOX_FILES.filter(
        e =>
          e.path !== 'src/datasources' ||
          e.file.includes('sqlite3.datasource.'),
      );
      const basicPrompt = {
        dataSourceClass: 'Sqlite3Datasource',
        repositoryBaseClass: 'DefaultCrudRepository',
      };
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            // Only use the sqlite3 datasource
            additionalFiles: files,
          }),
        )
        .withPrompts(basicPrompt)
        .withArguments(' --model DefaultModel');
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'default-model.repository.ts',
      );
      assert.file(expectedFile);
    });

    it('generates a crud repository from hyphened model file name', async () => {
      const basicPrompt = {
        dataSourceClass: 'MyDsDatasource',
        repositoryBaseClass: 'DefaultCrudRepository',
      };
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withPrompts(basicPrompt)
        .withArguments(' --model DefaultModel');
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'default-model.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /import {MyDsDataSource} from '..\/datasources';/,
      );
      assert.fileContent(
        expectedFile,
        /\@inject\('datasources.MyDS'\) dataSource: MyDsDataSource,/,
      );
      assert.fileContent(
        expectedFile,
        /export class DefaultModelRepository extends DefaultCrudRepository\</,
      );
      assert.fileContent(expectedFile, /typeof DefaultModel.prototype.id/);
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/default-model.repository';/,
      );
    });

    it('generates a crud repository from decorator defined model', async () => {
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withArguments(
          '--datasource dbmem --model DecoratorDefined --repositoryBaseClass DefaultCrudRepository',
        );
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'decorator-defined.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class DecoratorDefinedRepository extends DefaultCrudRepository\</,
      );
      assert.fileContent(
        expectedFile,
        /typeof DecoratorDefined.prototype.thePK/,
      );
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/decorator-defined.repository';/,
      );
    });
    it('generates a crud repository from custom base class', async () => {
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withArguments(
          '--datasource dbmem --model DecoratorDefined --repositoryBaseClass DefaultModelRepository',
        );
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'decorator-defined.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /import {DefaultModelRepository} from '.\/default-model.repository.base';/,
      );
      assert.fileContent(
        expectedFile,
        /export class DecoratorDefinedRepository extends DefaultModelRepository\</,
      );
      assert.fileContent(
        expectedFile,
        /typeof DecoratorDefined.prototype.thePK/,
      );
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/decorator-defined.repository';/,
      );
    });
  });

  describe('valid generation of kv repositories', () => {
    it('generates a kv repository from default model', async () => {
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withArguments(
          '--datasource dbkv --model DefaultModel --repositoryBaseClass DefaultKeyValueRepository',
        );
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'default-model.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /DefaultModelRepository extends DefaultKeyValueRepository</,
      );
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/default-model.repository';/,
      );
    });

    it('generates a kv repository from decorator defined model', async () => {
      const basicPrompt = {
        dataSourceClass: 'DbkvDatasource',
        repositoryBaseClass: 'DefaultKeyValueRepository',
      };
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withPrompts(basicPrompt)
        .withArguments('--model DecoratorDefined');
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'decorator-defined.repository.ts',
      );

      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /DecoratorDefinedRepository extends DefaultKeyValueRepository</,
      );
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/decorator-defined.repository';/,
      );
    });
  });

  describe('legacy JSON-based configuration', () => {
    it('loads config from `{name}.datasource.config.json`', async () => {
      const additionalFiles = [
        ...SANDBOX_FILES,
        {
          path: 'src/datasources',
          file: 'legacy.datasource.config.json',
          content: JSON.stringify({
            name: 'legacy',
            connector: 'memory',
          }),
        },
        {
          path: 'src/datasources',
          file: 'legacy.datasource.ts',
          content: '// dummy source file',
        },
      ];

      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {additionalFiles}),
        )
        .withPrompts({
          dataSourceClass: 'LegacyDatasource',
          modelNameList: ['DefaultModel'],
          repositoryBaseClass: 'DefaultCrudRepository',
        });

      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'default-model.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /import {LegacyDataSource} from '..\/datasources';/,
      );
      assert.fileContent(
        expectedFile,
        /\@inject\('datasources.legacy'\) dataSource: LegacyDataSource,/,
      );
      assert.fileContent(
        expectedFile,
        /export class DefaultModelRepository extends DefaultCrudRepository\</,
      );
      assert.fileContent(expectedFile, /typeof DefaultModel.prototype.id/);
      assert.file(INDEX_FILE);
      assert.fileContent(
        INDEX_FILE,
        /export \* from '.\/default-model.repository';/,
      );
    });
    it('generates repositry with custom repositoryBaseClass passed in --config', async () => {
      await testUtils
        .executeGenerator(generator)
        .inDir(sandbox.path, () =>
          testUtils.givenLBProject(sandbox.path, {
            additionalFiles: SANDBOX_FILES,
          }),
        )
        .withPrompts({
          dataSourceClass: 'dbmem',
          modelNameList: ['DecoratorDefined'],
          repositoryBaseClass: 'DefaultModelRepository',
        })
        .withArguments(`-c {"repositoryBaseClass":"DefaultModelRepository"}`);
      const expectedFile = path.join(
        sandbox.path,
        REPOSITORY_APP_PATH,
        'decorator-defined.repository.ts',
      );
      assert.file(expectedFile);
      assert.fileContent(
        expectedFile,
        /export class DecoratorDefinedRepository extends DefaultModelRepository\</,
      );
    });
  });
});

// Sandbox constants
const REPOSITORY_APP_PATH = 'src/repositories';
const INDEX_FILE = path.join(sandbox.path, REPOSITORY_APP_PATH, 'index.ts');
