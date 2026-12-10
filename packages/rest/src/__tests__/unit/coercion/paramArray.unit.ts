// Copyright IBM Corp. and LoopBack contributors 2026. All Rights Reserved.
// Node module: @loopback/rest
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

import {ParameterObject} from '@loopback/openapi-v3';
import {coerceParameter} from '../../../coercion/coerce-parameter';
import {expect} from '@loopback/testlab';

function numericKeyedObject(values: string[]) {
  const obj: Record<string, string> = {};
  values.forEach((v, i) => {
    obj[i.toString()] = v;
  });
  return obj;
}

const ARRAY_PARAM_WITH_MAX_ITEMS: ParameterObject = {
  in: 'query',
  name: 'vendorNumbers',
  schema: {
    type: 'array',
    items: {type: 'string'},
    maxItems: 30,
  },
};

const ARRAY_PARAM_WITHOUT_MAX_ITEMS: ParameterObject = {
  in: 'query',
  name: 'vendorNumbers',
  schema: {
    type: 'array',
    items: {type: 'string'},
  },
};

describe('coerce array query parameter from numeric-keyed object', () => {
  it('converts 21 values to array when maxItems is 30', async () => {
    const values = Array.from({length: 21}, (_, i) =>
      (1000000000 + i).toString(),
    );
    const result = await coerceParameter(
      numericKeyedObject(values),
      ARRAY_PARAM_WITH_MAX_ITEMS,
    );
    expect(result).to.eql(values);
  });

  it('rejects values exceeding maxItems', async () => {
    const values = Array.from({length: 31}, (_, i) =>
      (1000000000 + i).toString(),
    );
    let error: unknown;
    try {
      await coerceParameter(
        numericKeyedObject(values),
        ARRAY_PARAM_WITH_MAX_ITEMS,
      );
    } catch (err) {
      error = err;
    }
    expect(error).to.be.an.Error();
    expect(error).to.have.property('code', 'INVALID_PARAMETER_VALUE');
    expect(error)
      .to.have.property('details')
      .containDeep([
        {
          path: '',
          code: 'maxItems',
          message: 'must NOT have more than 30 items',
          info: {limit: 30},
        },
      ]);
  });

  it('does not convert when maxItems is not defined', async () => {
    const values = Array.from({length: 21}, (_, i) =>
      (1000000000 + i).toString(),
    );
    await expect(
      coerceParameter(
        numericKeyedObject(values),
        ARRAY_PARAM_WITHOUT_MAX_ITEMS,
      ),
    ).to.be.rejectedWith(/must be string|Invalid data/);
  });

  it('does not convert sparse numeric-keyed objects', async () => {
    const sparse = {'0': 'a', '2': 'c'};
    await expect(
      coerceParameter(sparse, ARRAY_PARAM_WITH_MAX_ITEMS),
    ).to.be.rejectedWith(/must be string|Invalid data/);
  });

  it('does not convert non-numeric objects', async () => {
    await expect(
      coerceParameter({foo: 'bar'}, ARRAY_PARAM_WITH_MAX_ITEMS),
    ).to.be.rejectedWith(/must be string|Invalid data/);
  });
});
