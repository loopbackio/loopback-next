// Copyright IBM Corp. and LoopBack contributors 2026. All Rights Reserved.
// Node module: @loopback/cli
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

const expect = require('@loopback/testlab').expect;
const {
  createPropertyTemplateData,
} = require('../../../generators/model/property-definition');

describe('createPropertyTemplateData', () => {
  it('maps an array of buffers to Buffer[]', () => {
    const data = createPropertyTemplateData({
      type: 'array',
      itemType: 'buffer',
    });
    expect(data.tsType).to.equal('Buffer[]');
    expect(data.type).to.equal("'array'");
    expect(data.itemType).to.equal("'buffer'");
  });

  it('maps an array of builtin types to a typed array', () => {
    const data = createPropertyTemplateData({
      type: 'array',
      itemType: 'number',
    });
    expect(data.tsType).to.equal('number[]');
  });

  it('maps a scalar buffer to Buffer', () => {
    const data = createPropertyTemplateData({type: 'buffer'});
    expect(data.tsType).to.equal('Buffer');
  });
});
