// Copyright IBM Corp. and LoopBack contributors 2019. All Rights Reserved.
// Node module: @loopback/cli
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

'use strict';

const TS_TYPES = ['string', 'number', 'object', 'boolean', 'any'];
const NON_TS_TYPES = ['geopoint', 'date'];
const BUILTIN_TYPES = [...TS_TYPES, ...NON_TS_TYPES];

module.exports = {
  createPropertyTemplateData,
  findBuiltinType,
  BUILTIN_TYPES,
};

/**
 * Convert property definition in LB4 style to data needed by model template
 * @param {object} val The property definition
 * @returns {object} Data for model-property template
 */
function createPropertyTemplateData(val) {
  // shallow clone the object - don't modify original data!
  val = {...val};

  // Default tsType is the type property
  val.tsType = val.type;

  // Override tsType based on certain type values
  if (val.type === 'array') {
    if (TS_TYPES.includes(val.itemType)) {
      val.tsType = `${val.itemType}[]`;
    } else if (val.itemType === 'buffer') {
      val.tsType = 'Buffer[]';
    } else {
      val.tsType = 'string[]';
    }
  } else if (val.type === 'buffer') {
    val.tsType = 'Buffer';
  } else if (val.type === 'Binary') {
    val.tsType = 'Buffer';
  }

  if (val.defaultFn) {
    val.defaultFn = `'${val.defaultFn}'`;
  }

  if (NON_TS_TYPES.includes(val.tsType)) {
    val.tsType = 'string';
  }

  if (
    val.defaultValue &&
    NON_TS_TYPES.concat(['string', 'any']).includes(val.type)
  ) {
    val.defaultValue = `'${val.defaultValue}'`;
  }

  // Convert Type to include '' for template
  val.type = `'${val.type}'`;
  if (val.itemType) {
    val.itemType = `'${val.itemType}'`;
  }

  // If required is false, we can delete it as that's the default assumption
  // for this field if not present. This helps to avoid polluting the
  // decorator with redundant properties.
  if (!val.required) {
    delete val.required;
  }

  // We only care about marking the `id` field as `id` and not fields that
  // are not the id so if this is false we delete it similar to `required`.
  if (!val.id) {
    delete val.id;
  }

  return val;
}

/**
 * Check if the type is a built-in type, return the canonical type name in
 * such case (e.g. convert 'String' to 'string').
 *
 * @param {string} typeName Property type name, e.g. 'String' or 'Address'
 * @returns {string|undefined}  Built-in type name (e.g. 'string') or undefined
 */
function findBuiltinType(typeName) {
  return BUILTIN_TYPES.find(t => t === typeName.toLowerCase());
}
