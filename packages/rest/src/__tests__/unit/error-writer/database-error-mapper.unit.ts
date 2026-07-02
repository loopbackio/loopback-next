// Copyright IBM Corp. and LoopBack contributors 2018,2020. All Rights Reserved.
// Node module: @loopback/rest
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

import {expect} from '@loopback/testlab';
import {HttpErrors} from '../../../index';
import {mapDatabaseErrorToHttpError} from '../../../error-writer/database-error-mapper';

describe('mapDatabaseErrorToHttpError', () => {
  const mappings = [
    ['UNIQUE_CONSTRAINT_VIOLATION', HttpErrors.Conflict, 409],
    ['LOCK_CONFLICT', HttpErrors.Conflict, 409],
    ['FOREIGN_KEY_VIOLATION', HttpErrors.UnprocessableEntity, 422],
    ['NOT_NULL_VIOLATION', HttpErrors.BadRequest, 400],
    ['CHECK_CONSTRAINT_VIOLATION', HttpErrors.BadRequest, 400],
    ['TABLE_NOT_FOUND', HttpErrors.BadRequest, 400],
    ['COLUMN_NOT_FOUND', HttpErrors.BadRequest, 400],
    ['GENERATED_COLUMN_VIOLATION', HttpErrors.BadRequest, 400],
    ['DATA_TYPE_MISMATCH', HttpErrors.BadRequest, 400],
    ['SYNTAX_ERROR', HttpErrors.BadRequest, 400],
    ['QUERY_TIMEOUT', HttpErrors.GatewayTimeout, 504],
    ['CONNECTION_FAILURE', HttpErrors.ServiceUnavailable, 503],
    ['DATABASE_ERROR', HttpErrors.InternalServerError, 500],
  ] as const;

  for (const [domainCode, ErrorClass, statusCode] of mappings) {
    it(`maps ${domainCode} to HTTP ${statusCode}`, () => {
      const result = mapDatabaseErrorToHttpError({domainCode});
      expect(result).to.be.instanceOf(ErrorClass);
      expect(result).to.have.property('statusCode', statusCode);
    });
  }

  it('uses the standardized message and does not leak the driver message', () => {
    const result = mapDatabaseErrorToHttpError({
      domainCode: 'UNIQUE_CONSTRAINT_VIOLATION',
      message: "Duplicate entry 'foo' for key 'users.email'",
    });
    expect(result).to.be.instanceOf(HttpErrors.Conflict);
    expect(result).to.have.property(
      'message',
      'A record with this unique value already exists.',
    );
    expect(result).to.not.have.property(
      'message',
      "Duplicate entry 'foo' for key 'users.email'",
    );
  });

  it('reads domainCode, not code', () => {
    const result = mapDatabaseErrorToHttpError({
      code: 'UNIQUE_CONSTRAINT_VIOLATION',
    });
    expect(result).to.eql({code: 'UNIQUE_CONSTRAINT_VIOLATION'});
  });

  it('returns an error with an unknown domainCode unchanged', () => {
    const error = {domainCode: 'SOMETHING_ELSE', message: 'boom'};
    expect(mapDatabaseErrorToHttpError(error)).to.equal(error);
  });

  it('returns an error without domainCode unchanged', () => {
    const error = {code: 'ER_DUP_ENTRY', message: 'Duplicate entry'};
    expect(mapDatabaseErrorToHttpError(error)).to.equal(error);
  });

  it('returns a generic Error unchanged', () => {
    const error = new Error('Something went wrong');
    expect(mapDatabaseErrorToHttpError(error)).to.equal(error);
  });

  it('returns null unchanged', () => {
    expect(mapDatabaseErrorToHttpError(null)).to.equal(null);
  });

  it('returns undefined unchanged', () => {
    expect(mapDatabaseErrorToHttpError(undefined)).to.equal(undefined);
  });

  it('returns primitive values unchanged', () => {
    expect(mapDatabaseErrorToHttpError('database error')).to.equal(
      'database error',
    );
    expect(mapDatabaseErrorToHttpError(123)).to.equal(123);
    expect(mapDatabaseErrorToHttpError(false)).to.equal(false);
  });

  it('returns the error unchanged when mapping is disabled', () => {
    const error = {domainCode: 'UNIQUE_CONSTRAINT_VIOLATION'};
    expect(mapDatabaseErrorToHttpError(error, {enabled: false})).to.equal(
      error,
    );
  });
});
