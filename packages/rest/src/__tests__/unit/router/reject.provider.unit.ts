// Copyright IBM Corp. and LoopBack contributors 2019,2020. All Rights Reserved.
// Node module: @loopback/rest
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

import {
  expect,
  ExpressContextStub,
  sinon,
  SinonSpy,
  stubExpressContext,
} from '@loopback/testlab';
import {
  LogError,
  mapErrorCodeToStatusCode,
  Reject,
  RejectProvider,
} from '../../..';

describe('mapErrorCodeToStatusCode', () => {
  it('maps ENTITY_NOT_FOUND to status code 404', () => {
    expect(mapErrorCodeToStatusCode('ENTITY_NOT_FOUND')).to.equal(404);
  });

  it('returns undefined for an unknown code', () => {
    expect(mapErrorCodeToStatusCode('UNKNOWN_CODE')).to.equal(undefined);
  });

  it('returns undefined when no code is provided', () => {
    expect(mapErrorCodeToStatusCode()).to.equal(undefined);
  });

  it('does not map inherited object properties', () => {
    expect(mapErrorCodeToStatusCode('constructor')).to.equal(undefined);
  });
});

describe('reject', () => {
  const noopLogger: LogError = () => {};
  const testError = new Error('test error');
  let contextStub: ExpressContextStub;

  beforeEach(givenStubbedContext);

  it('returns HTTP response with status code 500 by default', async () => {
    const reject = RejectProvider.value(noopLogger);

    reject(contextStub, testError);
    const result = await contextStub.result;

    expect(result).to.have.property('statusCode', 500);
  });

  it('converts error code ENTITY_NOT_FOUND to status code 404', async () => {
    const reject = RejectProvider.value(noopLogger);

    const notFoundError: Error & {code?: string} = new Error('not found');
    notFoundError.code = 'ENTITY_NOT_FOUND';

    reject(contextStub, notFoundError);
    const result = await contextStub.result;

    expect(result.statusCode).to.equal(404);
  });

  it('allows a custom reject to map an error code', async () => {
    const reject: Reject = ({response}, error) => {
      const err = error as Error & {code?: string};
      response.statusCode = mapErrorCodeToStatusCode(err.code) ?? 500;
      response.end();
    };
    const notFoundError: Error & {code?: string} = new Error('not found');
    notFoundError.code = 'ENTITY_NOT_FOUND';

    reject(contextStub, notFoundError);
    const result = await contextStub.result;

    expect(result.statusCode).to.equal(404);
  });

  it('logs the error', async () => {
    const logger = sinon.spy() as LogError & SinonSpy;
    const reject = RejectProvider.value(logger);

    reject(contextStub, testError);
    await contextStub.result;

    sinon.assert.calledWith(logger, testError, 500, contextStub.request);
  });

  function givenStubbedContext() {
    contextStub = stubExpressContext();
  }
});
