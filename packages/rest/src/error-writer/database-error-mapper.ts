import HttpErrors from 'http-errors';

export interface DatabaseErrorMappingOptions {
  /**
   * Whether to map database domain errors to HTTP errors.
   * @defaultValue true
   */
  enabled?: boolean;
}

type HttpErrorCtor = new (message?: string) => Error;

interface MappingRule {
  httpError: HttpErrorCtor;
  message: string;
}

const RULES: Readonly<Record<string, MappingRule>> = {
  UNIQUE_CONSTRAINT_VIOLATION: {
    httpError: HttpErrors.Conflict,
    message: 'A record with this unique value already exists.',
  },
  LOCK_CONFLICT: {
    httpError: HttpErrors.Conflict,
    message: 'The operation could not be completed due to a concurrent lock.',
  },
  FOREIGN_KEY_VIOLATION: {
    httpError: HttpErrors.UnprocessableEntity,
    message: 'The referenced record does not exist.',
  },
  NOT_NULL_VIOLATION: {
    httpError: HttpErrors.BadRequest,
    message: 'A required property was missing or provided as null.',
  },
  CHECK_CONSTRAINT_VIOLATION: {
    httpError: HttpErrors.BadRequest,
    message: 'The provided value violates a field constraint.',
  },
  TABLE_NOT_FOUND: {
    httpError: HttpErrors.BadRequest,
    message: 'The requested database table or relation does not exist.',
  },
  COLUMN_NOT_FOUND: {
    httpError: HttpErrors.BadRequest,
    message: 'The requested database column does not exist.',
  },
  GENERATED_COLUMN_VIOLATION: {
    httpError: HttpErrors.BadRequest,
    message: 'Attempted to modify a read-only or computed property.',
  },
  DATA_TYPE_MISMATCH: {
    httpError: HttpErrors.BadRequest,
    message: 'One or more properties contained invalid data types.',
  },
  SYNTAX_ERROR: {
    httpError: HttpErrors.BadRequest,
    message: 'A database syntax or parse error occurred.',
  },
  QUERY_TIMEOUT: {
    httpError: HttpErrors.GatewayTimeout,
    message: 'The database query execution timed out.',
  },
  CONNECTION_FAILURE: {
    httpError: HttpErrors.ServiceUnavailable,
    message: 'Database service is temporarily unavailable.',
  },
  DATABASE_ERROR: {
    httpError: HttpErrors.InternalServerError,
    message: 'A database error occurred.',
  },
};

export function mapDatabaseErrorToHttpError(
  err: unknown,
  options: DatabaseErrorMappingOptions = {enabled: true},
): unknown {
  if (!err || typeof err !== 'object' || options.enabled === false) {
    return err;
  }

  const code = (err as {domainCode?: string}).domainCode;
  if (!code) return err;

  const rule = RULES[code];
  if (!rule) return err;

  return new rule.httpError(rule.message);
}
