// Copyright IBM Corp. and LoopBack contributors 2018,2020. All Rights Reserved.
// Node module: @loopback/rest
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

import {expect} from '@loopback/testlab';
import {AnyObject} from '@loopback/repository';
import {HandlerContext, HttpErrors} from '../../../index';
import {RejectProvider} from '../../../providers/reject.provider';

describe('RejectProvider', () => {
  it('maps a domainCode error to the corresponding HTTP error', () => {
    const logged: unknown[] = [];
    const reject = RejectProvider.value(
      (err, status, req) => {
        logged.push({err, status, req});
      },
      undefined,
      {enabled: true},
    );

    const response = createFakeResponse();
    const request = createFakeRequest();

    reject(
      {request, response} as unknown as HandlerContext,
      Object.assign(new Error('driver message'), {
        domainCode: 'UNIQUE_CONSTRAINT_VIOLATION',
        code: 'ER_DUP_ENTRY',
      }),
    );

    expect(response.statusCode).to.equal(409);
    expect(response.body).to.have.property('error');
    expect(response.body?.error).to.have.property(
      'message',
      'A record with this unique value already exists.',
    );
  });

  it('logs the original error, not the mapped HttpError', () => {
    let loggedErr: unknown;
    const reject = RejectProvider.value(
      (err, status) => {
        loggedErr = err;
      },
      undefined,
      {enabled: true},
    );

    const original = Object.assign(new Error('driver message'), {
      domainCode: 'CONNECTION_FAILURE',
      code: 'ECONNREFUSED',
    });

    reject(
      {
        request: createFakeRequest(),
        response: createFakeResponse(),
      } as unknown as HandlerContext,
      original,
    );

    expect(loggedErr).to.equal(original);
    expect(loggedErr).to.have.property('code', 'ECONNREFUSED');
  });

  it('maps ENTITY_NOT_FOUND to 404 via codeToStatusCodeMap', () => {
    const reject = RejectProvider.value(() => {}, undefined, {enabled: true});

    const response = createFakeResponse();
    const error = Object.assign(new Error('Entity not found'), {
      code: 'ENTITY_NOT_FOUND',
    });

    reject(
      {request: createFakeRequest(), response} as unknown as HandlerContext,
      error,
    );

    expect(response.statusCode).to.equal(404);
  });

  it('leaves an HttpError statusCode untouched', () => {
    const reject = RejectProvider.value(() => {}, undefined, {enabled: true});

    const response = createFakeResponse();
    reject(
      {request: createFakeRequest(), response} as unknown as HandlerContext,
      new HttpErrors.BadRequest('bad input'),
    );

    expect(response.statusCode).to.equal(400);
  });

  it('falls back to 500 for an unknown error', () => {
    const reject = RejectProvider.value(() => {}, undefined, {enabled: true});

    const response = createFakeResponse();
    reject(
      {request: createFakeRequest(), response} as unknown as HandlerContext,
      new Error('boom'),
    );

    expect(response.statusCode).to.equal(500);
  });

  it('returns 500 for a domainCode error when mapping is disabled', () => {
    const reject = RejectProvider.value(() => {}, undefined, {enabled: false});

    const response = createFakeResponse();
    reject(
      {request: createFakeRequest(), response} as unknown as HandlerContext,
      Object.assign(new Error('driver message'), {
        domainCode: 'UNIQUE_CONSTRAINT_VIOLATION',
      }),
    );

    expect(response.statusCode).to.equal(500);
  });
});

function createFakeResponse(): AnyObject & {
  statusCode?: number;
  body?: AnyObject;
} {
  const response: AnyObject & {
    statusCode?: number;
    body?: AnyObject;
  } = {
    statusCode: undefined,
    body: undefined,
    setHeader() {
      return this;
    },
    end(body: string) {
      this.body = body ? JSON.parse(body) : undefined;
      return this;
    },
    writeHead(code: number) {
      this.statusCode = code;
      return this;
    },
  };
  return response;
}

function createFakeRequest(): AnyObject {
  return {headers: {accept: 'application/json'}};
}
