const expect = require('@loopback/testlab').expect;
const {
  getMethodName,
  generateControllerSpecs,
} = require('../../../generators/openapi/spec-helper');

describe('Spec Helpers', () => {
  describe('getMethodName', () => {
    it('returns `x-operation-name` without `operationId` set.', () => {
      const spec = {
        'x-operation-name': 'foo',
      };

      const result = getMethodName(spec);

      expect(result).to.equal('foo');
    });

    it('returns `x-operation-name` with `operationId` set.', () => {
      const spec = {
        'x-operation-name': 'foo',
        operationId: 'bar',
      };

      const result = getMethodName(spec);

      expect(result).to.equal('foo');
    });

    it('returns `operationId` without `x-operation-name` set.', () => {
      const spec = {
        operationId: 'baz',
      };

      const result = getMethodName(spec);

      expect(result).to.equal('baz');
    });

    it('throws an error when neither `x-operation-name` nor `operationId` is set.', () => {
      const spec = {};

      const result = () => getMethodName(spec);

      expect(result).to.throw(
        'Could not infer method name from OpenAPI Operation Object. OpenAPI Operation Objects must have either `x-operation-name` or `operationId`.',
      );
    });
  });

  describe('generateControllerSpecs', () => {
    function restImportsFor(operations) {
      const apiSpec = {
        openapi: '3.0.0',
        info: {title: 'test', version: '1.0.0'},
        paths: {'/items': operations},
      };
      const [controllerSpec] = generateControllerSpecs(apiSpec, {});
      return controllerSpec.restImports;
    }

    it('imports only `api` and `operation` without parameters or body', () => {
      const restImports = restImportsFor({
        get: {operationId: 'listItems', responses: {}},
      });

      expect(restImports).to.eql(['api', 'operation']);
    });

    it('imports `param` when an operation has parameters', () => {
      const restImports = restImportsFor({
        get: {
          operationId: 'listItems',
          parameters: [{name: 'limit', in: 'query', schema: {type: 'number'}}],
          responses: {},
        },
      });

      expect(restImports).to.eql(['api', 'operation', 'param']);
    });

    it('imports `requestBody` when an operation has a request body', () => {
      const restImports = restImportsFor({
        post: {
          operationId: 'createItem',
          requestBody: {content: {'text/plain': {}}},
          responses: {},
        },
      });

      expect(restImports).to.eql(['api', 'operation', 'requestBody']);
    });

    it('keeps a stable order across operations', () => {
      const restImports = restImportsFor({
        post: {
          operationId: 'createItem',
          requestBody: {content: {'text/plain': {}}},
          responses: {},
        },
        get: {
          operationId: 'listItems',
          parameters: [{name: 'limit', in: 'query', schema: {type: 'number'}}],
          responses: {},
        },
      });

      expect(restImports).to.eql(['api', 'operation', 'param', 'requestBody']);
    });
  });
});
