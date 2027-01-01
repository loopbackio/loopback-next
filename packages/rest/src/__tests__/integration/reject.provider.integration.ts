// Copyright IBM Corp. and LoopBack contributors 2018,2020. All Rights Reserved.
// Node module: @loopback/rest
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

import {Client, createRestAppClient, expect} from '@loopback/testlab';
import {get, RestApplication, RestBindings} from '../..';

describe('RejectProvider - database error mapping', () => {
  let app: RestApplication;
  let client: Client;

  class TestController {
    @get('/test-unique-error')
    testUniqueError() {
      throw givenDomainError('UNIQUE_CONSTRAINT_VIOLATION', 'ER_DUP_ENTRY');
    }

    @get('/test-lock-conflict')
    testLockConflict() {
      throw givenDomainError('LOCK_CONFLICT', 'ER_LOCK_DEADLOCK');
    }

    @get('/test-foreign-key')
    testForeignKey() {
      throw givenDomainError('FOREIGN_KEY_VIOLATION', 'ER_NO_REFERENCED_ROW_2');
    }

    @get('/test-not-null')
    testNotNull() {
      throw givenDomainError('NOT_NULL_VIOLATION', 'ER_BAD_NULL_ERROR');
    }

    @get('/test-timeout')
    testTimeout() {
      throw givenDomainError('QUERY_TIMEOUT', 'ER_QUERY_TIMEOUT');
    }

    @get('/test-table-not-found')
    testTableNotFound() {
      throw givenDomainError('TABLE_NOT_FOUND', 'ER_NO_SUCH_TABLE');
    }

    @get('/test-connection')
    testConnection() {
      throw givenDomainError('CONNECTION_FAILURE', 'ECONNREFUSED');
    }

    @get('/test-plain-error')
    testPlainError() {
      throw new Error('plain error');
    }

    @get('/test-entity-not-found')
    testEntityNotFound() {
      throw Object.assign(new Error('Entity not found: User with id 1'), {
        code: 'ENTITY_NOT_FOUND',
      });
    }
  }

  beforeEach(() => {
    app = new RestApplication({rest: {port: 0}});
    app.bind(RestBindings.SequenceActions.LOG_ERROR).to(() => {});
    app.controller(TestController);
  });

  afterEach(async () => {
    if (app) await app.stop();
  });

  async function start(): Promise<Client> {
    await app.start();
    client = createRestAppClient(app);
    return client;
  }

  it('maps UNIQUE_CONSTRAINT_VIOLATION to 409 with standardized message', async () => {
    await start();
    const res = await client.get('/test-unique-error').expect(409);
    expect(res.body.error.statusCode).to.equal(409);
    expect(res.body.error.message).to.equal(
      'A record with this unique value already exists.',
    );
  });

  it('maps LOCK_CONFLICT to 409', async () => {
    await start();
    await client.get('/test-lock-conflict').expect(409);
  });

  it('maps FOREIGN_KEY_VIOLATION to 422', async () => {
    await start();
    await client.get('/test-foreign-key').expect(422);
  });

  it('maps NOT_NULL_VIOLATION to 400', async () => {
    await start();
    await client.get('/test-not-null').expect(400);
  });

  it('maps QUERY_TIMEOUT to 504', async () => {
    await start();
    const res = await client.get('/test-timeout').expect(504);
    expect(res.body.error.statusCode).to.equal(504);
  });

  it('maps TABLE_NOT_FOUND to 400', async () => {
    await start();
    await client.get('/test-table-not-found').expect(400);
  });

  it('maps CONNECTION_FAILURE to 503', async () => {
    await start();
    const res = await client.get('/test-connection').expect(503);
    expect(res.body.error.statusCode).to.equal(503);
  });

  it('does not leak the driver message in the response', async () => {
    await start();
    const res = await client.get('/test-unique-error').expect(409);
    expect(res.body.error.message).to.not.containEql('driver message');
    expect(res.body.error.message).to.not.containEql('ER_DUP_ENTRY');
  });

  it('passes through a plain Error as 500', async () => {
    await start();
    const res = await client.get('/test-plain-error').expect(500);
    expect(res.body.error.statusCode).to.equal(500);
  });

  it('still maps ENTITY_NOT_FOUND to 404', async () => {
    await start();
    const res = await client.get('/test-entity-not-found').expect(404);
    expect(res.body.error.statusCode).to.equal(404);
  });

  it('returns 500 when mapping is disabled', async () => {
    app.bind(RestBindings.DATABASE_ERROR_MAPPING_OPTIONS).to({enabled: false});
    await start();
    const res = await client.get('/test-unique-error').expect(500);
    expect(res.body.error.statusCode).to.equal(500);
  });

  it('does not map when mapping is enabled but domainCode is unknown', async () => {
    app.bind(RestBindings.DATABASE_ERROR_MAPPING_OPTIONS).to({enabled: true});
    await start();
    const res = await client.get('/test-plain-error').expect(500);
    expect(res.body.error.statusCode).to.equal(500);
  });
});

function givenDomainError(domainCode: string, rawCode: string) {
  const err = new Error(`driver message that must not leak (${rawCode})`);
  Object.assign(err, {domainCode, code: rawCode});
  return err;
}
