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
    function implementationOf(operation) {
      const apiSpec = {
        openapi: '3.0.0',
        info: {title: 'Pet API', version: '1.0.0'},
        paths: {'/pets': {post: {operationId: 'getPet', ...operation}}},
      };
      const [controller] = generateControllerSpecs(apiSpec, {
        objectTypeMapping: new Map(),
        schemaMapping: {},
      });
      return controller.methods[0].implementation;
    }

    it('passes a hyphenated parameter by the name the method declares', () => {
      const implementation = implementationOf({
        parameters: [
          {
            name: 'pet-id',
            in: 'query',
            required: true,
            schema: {type: 'string'},
          },
        ],
        responses: {200: {description: 'ok'}},
      });

      expect(implementation).to.equal(
        'return this.openApiService.getPet(petId);',
      );
    });

    it('passes the request body by the name the method declares', () => {
      const implementation = implementationOf({
        parameters: [{name: 'limit', in: 'query', schema: {type: 'number'}}],
        requestBody: {
          content: {'application/json': {schema: {type: 'string'}}},
        },
        responses: {200: {description: 'ok'}},
      });

      expect(implementation).to.equal(
        'return this.openApiService.getPet(limit, _requestBody);',
      );
    });
  });
});
