// Copyright IBM Corp. and LoopBack contributors 2019,2020. All Rights Reserved.
// Node module: @loopback/repository-json-schema
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

import {MetadataInspector, Reflector} from '@loopback/core';
import {
  Entity,
  MODEL_KEY,
  ModelDefinitionSyntax,
  PropertyType,
  belongsTo,
  hasMany,
  model,
  property,
} from '@loopback/repository';
import {expect} from '@loopback/testlab';
import {
  JSON_SCHEMA_KEY,
  JsonSchema,
  getJsonSchema,
  modelToJsonSchema,
} from '../..';
import {expectValidJsonSchema} from '../helpers/expect-valid-json-schema';

describe('build-schema', () => {
  describe('modelToJsonSchema', () => {
    context('properties conversion', () => {
      it('reports error for property without type (`null`)', () => {
        // We cannot use `@model()` and `@property()` decorators because
        // they no longer allow missing property type. Fortunately,
        // it's possible to reproduce the problematic edge case by
        // creating the model definition object directly.
        class TestModel {}
        const definition: ModelDefinitionSyntax = {
          name: 'TestModel',
          properties: {
            nul: {type: null as unknown as PropertyType},
          },
        };
        Reflector.defineMetadata(MODEL_KEY.key, definition, TestModel);

        expect(() => modelToJsonSchema(TestModel)).to.throw(
          /Property TestModel.nul does not have "type" in its definition/,
        );
      });

      it('reports error for property without type (`undefined`)', () => {
        // We cannot use `@model()` and `@property()` decorators because
        // they no longer allow missing property type. Fortunately,
        // it's possible to reproduce the problematic edge case by
        // creating the model definition object directly.
        class TestModel {}
        const definition: ModelDefinitionSyntax = {
          name: 'TestModel',
          properties: {
            undef: {type: undefined as unknown as PropertyType},
          },
        };
        Reflector.defineMetadata(MODEL_KEY.key, definition, TestModel);

        expect(() => modelToJsonSchema(TestModel)).to.throw(
          /Property TestModel.undef does not have "type" in its definition/,
        );
      });

      it('allows property of Binary type', () => {
        @model()
        class TestModel {
          @property({type: 'Binary'})
          image: Buffer;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema).to.eql({
          title: 'TestModel',
          type: 'object',
          properties: {
            image: {type: 'string', format: 'binary'},
          },
          additionalProperties: false,
        });
      });

      it('allows property of buffer type', () => {
        @model()
        class TestModel {
          @property({type: 'buffer'})
          image: Buffer;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema).to.eql({
          title: 'TestModel',
          type: 'object',
          properties: {
            image: {type: 'string', format: 'buffer'},
          },
          additionalProperties: false,
        });
      });

      it('allows property of null type', () => {
        @model()
        class TestModel {
          @property({type: 'null'})
          nul: null;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema).to.eql({
          title: 'TestModel',
          type: 'object',
          properties: {nul: {type: 'null'}},
          additionalProperties: false,
        });
        expectValidJsonSchema(jsonSchema);
      });

      it('does not convert properties that have not been decorated', () => {
        @model()
        class NoPropertyMeta {
          prop: string;
        }

        @model()
        class OnePropertyDecorated {
          @property()
          foo: string;
          bar: boolean;
          baz: number;
        }

        const noPropJson = modelToJsonSchema(NoPropertyMeta);
        const onePropJson = modelToJsonSchema(OnePropertyDecorated);
        expect(noPropJson).to.not.have.key('properties');
        expectValidJsonSchema(noPropJson);
        expect(onePropJson.properties).to.deepEqual({
          foo: {
            type: 'string',
          },
        });
        expectValidJsonSchema(onePropJson);
      });

      it('does not convert models that have not been decorated with @model()', () => {
        class Empty {}

        class NoModelMeta {
          @property()
          foo: string;
          bar: number;
        }

        const emptyJson = modelToJsonSchema(Empty);
        const noModelMetaJson = modelToJsonSchema(NoModelMeta);
        expect(emptyJson).to.eql({});
        expectValidJsonSchema(emptyJson);
        expect(noModelMetaJson).to.eql({});
        expectValidJsonSchema(noModelMetaJson);
      });

      it('infers "title" property from constructor name', () => {
        @model()
        class TestModel {
          @property()
          foo: string;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.title).to.eql('TestModel');
        expectValidJsonSchema(jsonSchema);
      });

      it('overrides "title" property if explicitly given', () => {
        @model({title: 'NewName'})
        class TestModel {
          @property()
          foo: string;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.title).to.eql('NewName');
        expectValidJsonSchema(jsonSchema);
      });

      it('retains "description" properties from top-level metadata', () => {
        const topMeta = {
          description: 'Test description',
        };

        @model(topMeta)
        class TestModel {
          @property()
          foo: string;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.description).to.eql(topMeta.description);
        expectValidJsonSchema(jsonSchema);
      });

      it('properly converts string, number, and boolean properties', () => {
        @model()
        class TestModel {
          @property()
          str: string;
          @property()
          num: number;
          @property()
          bool: boolean;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.deepEqual({
          str: {
            type: 'string',
          },
          num: {
            type: 'number',
          },
          bool: {
            type: 'boolean',
          },
        });
        expectValidJsonSchema(jsonSchema);
      });

      it('properly converts date property', () => {
        @model()
        class TestModel {
          @property()
          date: Date;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.deepEqual({
          date: {
            type: 'string',
            format: 'date-time',
          },
        });
        expectValidJsonSchema(jsonSchema);
      });

      it('properly converts object properties', () => {
        @model()
        class TestModel {
          @property()
          obj: object;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.deepEqual({
          obj: {
            type: 'object',
          },
        });
        expectValidJsonSchema(jsonSchema);
      });

      it('properly converts any properties', () => {
        @model()
        class TestModel {
          @property({
            type: 'any',
          })
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          anyProp: any;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.deepEqual({
          anyProp: {},
        });

        expectValidJsonSchema(jsonSchema);
      });

      it('properly converts primitive array properties', () => {
        @model()
        class TestModel {
          @property.array(Number)
          numArr: number[];
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.deepEqual({
          numArr: {
            type: 'array',
            items: {
              type: 'number',
            },
          },
        });
        expectValidJsonSchema(jsonSchema);
      });

      it('properly converts optional primitive array properties', () => {
        @model()
        class TestModel {
          @property.array('number')
          numArr?: number[];
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.deepEqual({
          numArr: {
            type: 'array',
            items: {
              type: 'number',
            },
          },
        });
        expectValidJsonSchema(jsonSchema);
      });

      it('properly converts nested array property when json schema provided', () => {
        @model()
        class TestModel {
          // alternatively use @property.array('array')
          @property.array(Array, {
            jsonSchema: {
              type: 'array',
              items: {type: 'string'},
            },
          })
          nestedArr: Array<Array<string>>;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.deepEqual({
          nestedArr: {
            type: 'array',
            items: {
              type: 'array',
              items: {
                type: 'string',
              },
            },
          },
        });
        expectValidJsonSchema(jsonSchema);
      });

      it('properly converts properties with enum in json schema', () => {
        enum QueryLanguage {
          JSON = 'json',
          SQL = 'sql',
          MONGO = 'mongo',
        }

        @model()
        class TestModel {
          @property({
            type: 'string',
            required: true,
            jsonSchema: {
              enum: Object.values(QueryLanguage),
            },
          })
          queryLanguage: QueryLanguage;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.eql({
          queryLanguage: {
            type: 'string',
            enum: ['json', 'sql', 'mongo'],
          },
        });
      });

      it('properly converts properties with array and json schema', () => {
        @model()
        class TestModel {
          @property.array(String, {
            jsonSchema: {
              format: 'email',
              minLength: 5,
              maxLength: 50,
              transform: ['toLowerCase'],
            },
          })
          emails?: string[];
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.eql({
          emails: {
            type: 'array',
            items: {
              type: 'string',
              format: 'email',
              minLength: 5,
              maxLength: 50,
              transform: ['toLowerCase'],
            },
          },
        });
      });

      it('throws for nested array property when json schema is missing', () => {
        @model()
        class RecursiveArray {
          @property.array(Array)
          recArr: string[][];
        }

        expect.throws(
          () => {
            modelToJsonSchema(RecursiveArray);
          },
          Error,
          'You must provide the "jsonSchema" field when define a nested array property',
        );
      });

      it('supports explicit primitive type decoration via strings', () => {
        @model()
        class TestModel {
          @property({type: 'string'})
          hardStr: number;
          @property({type: 'boolean'})
          hardBool: string;
          @property({type: 'number'})
          hardNum: boolean;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.deepEqual({
          hardStr: {
            type: 'string',
          },
          hardBool: {
            type: 'boolean',
          },
          hardNum: {
            type: 'number',
          },
        });
        expectValidJsonSchema(jsonSchema);
      });

      it('maps "required" keyword to the schema appropriately', () => {
        @model()
        class TestModel {
          @property({required: false})
          propOne: string;
          @property({required: true})
          propTwo: string;
          @property()
          propThree: number;
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.required).to.deepEqual(['propTwo']);
        expectValidJsonSchema(jsonSchema);
      });

      it('errors out when explicit type decoration is not primitive', () => {
        @model()
        class TestModel {
          @property({type: 'NotPrimitive'})
          bad: string;
        }

        expect(() => modelToJsonSchema(TestModel)).to.throw(/Unsupported type/);
      });

      it('properly converts array of types defined by strings', () => {
        @model()
        class TestModel {
          @property({type: 'array', itemType: 'number'})
          num: number[];
        }

        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.properties).to.eql({
          num: {
            type: 'array',
            items: {
              type: 'number',
            },
          },
        });
      });
      it('adds index info in description', () => {
        @model()
        class TestModel {
          @property({
            type: 'string',
            required: true,
            index: {unique: true},
            jsonSchema: {
              format: 'email',
              maxLength: 50,
              minLength: 5,
            },
          })
          email: string;
        }
        const jsonSchema = modelToJsonSchema(TestModel);
        expect(jsonSchema.description).to.eql(
          '{"indexInfo":{"email":{"unique":true}}}',
        );
      });

      context('with custom type properties', () => {
        it('properly converts undecorated custom type properties', () => {
          class CustomType {
            prop: string;
          }

          @model()
          class TestModel {
            @property()
            cusType: CustomType;
          }

          const jsonSchema = modelToJsonSchema(TestModel);
          expect(jsonSchema.properties).to.deepEqual({
            cusType: {
              $ref: '#/definitions/CustomType',
            },
          });
          expect(jsonSchema).to.not.have.key('definitions');
          expectValidJsonSchema(jsonSchema);
        });

        it('properly converts decorated custom type properties', () => {
          @model()
          class CustomType {
            @property()
            prop: string;
          }

          @model()
          class TestModel {
            @property()
            cusType: CustomType;
          }

          const jsonSchema = modelToJsonSchema(TestModel);
          expect(jsonSchema.properties).to.deepEqual({
            cusType: {
              $ref: '#/definitions/CustomType',
            },
          });
          expect(jsonSchema.definitions).to.deepEqual({
            CustomType: {
              title: 'CustomType',
              type: 'object',
              properties: {
                prop: {
                  type: 'string',
                },
              },
              additionalProperties: false,
            },
          });
          expectValidJsonSchema(jsonSchema);
        });

        it('properly converts decorated properties with {partial: true}', () => {
          @model()
          class CustomType {
            @property()
            prop: string;

            @property({required: true})
            requiredProp: string;
          }

          @model()
          class TestModel {
            @property(CustomType)
            cusType: CustomType;
          }

          const jsonSchema = modelToJsonSchema(TestModel, {partial: true});
          expect(jsonSchema.properties).to.deepEqual({
            cusType: {$ref: '#/definitions/CustomType'},
          });
          expect(jsonSchema.definitions).to.deepEqual({
            CustomType: {
              title: 'CustomType',
              type: 'object',
              properties: {
                prop: {
                  type: 'string',
                },
                requiredProp: {
                  type: 'string',
                },
              },
              required: ['requiredProp'],
              additionalProperties: false,
            },
          });
          expectValidJsonSchema(jsonSchema);
        });

        it("properly converts decorated properties with {partial: 'deep'}", () => {
          @model()
          class CustomType {
            @property()
            prop: string;

            @property({required: true})
            requiredProp: string;
          }

          @model()
          class TestModel {
            @property(CustomType)
            cusType: CustomType;
          }

          const jsonSchema = modelToJsonSchema(TestModel, {partial: 'deep'});
          expect(jsonSchema.properties).to.deepEqual({
            cusType: {$ref: '#/definitions/CustomTypePartial'},
          });
          expect(jsonSchema.definitions).to.deepEqual({
            CustomTypePartial: {
              title: 'CustomTypePartial',
              type: 'object',
              description:
                "(tsType: Partial<CustomType>, schemaOptions: { partial: 'deep' })",
              properties: {
                prop: {
                  type: 'string',
                },
                requiredProp: {
                  type: 'string',
                },
              },
              additionalProperties: false,
            },
          });
          expectValidJsonSchema(jsonSchema);
        });

        it('properly converts undecorated custom array type properties', () => {
          class CustomType {
            prop: string;
          }

          @model()
          class TestModel {
            @property.array(CustomType)
            cusArr: CustomType[];
          }

          const jsonSchema = modelToJsonSchema(TestModel);
          expect(jsonSchema.properties).to.deepEqual({
            cusArr: {
              type: 'array',
              items: {
                $ref: '#/definitions/CustomType',
              },
            },
          });
          expectValidJsonSchema(jsonSchema);
        });

        it('properly converts decorated custom array type properties', () => {
          @model()
          class CustomType {
            @property()
            prop: string;
          }

          @model()
          class TestModel {
            @property.array(CustomType)
            cusType: CustomType[];
          }

          const jsonSchema = modelToJsonSchema(TestModel);
          expect(jsonSchema.properties).to.deepEqual({
            cusType: {
              type: 'array',
              items: {$ref: '#/definitions/CustomType'},
            },
          });
          expect(jsonSchema.definitions).to.deepEqual({
            CustomType: {
              title: 'CustomType',
              type: 'object',
              properties: {
                prop: {
                  type: 'string',
                },
              },
              additionalProperties: false,
            },
          });
          expectValidJsonSchema(jsonSchema);
        });

        it('properly converts decorated custom array type properties with partial', () => {
          @model()
          class CustomType {
            @property()
            prop: string;

            @property({required: true})
            requiredProp: string;
          }

          @model()
          class TestModel {
            @property.array(CustomType)
            cusType: CustomType[];
          }

          const jsonSchema = modelToJsonSchema(TestModel, {partial: 'deep'});
          expect(jsonSchema.properties).to.deepEqual({
            cusType: {
              type: 'array',
              items: {$ref: '#/definitions/CustomTypePartial'},
            },
          });
          expect(jsonSchema.definitions).to.deepEqual({
            CustomTypePartial: {
              title: 'CustomTypePartial',
              type: 'object',
              description:
                "(tsType: Partial<CustomType>, schemaOptions: { partial: 'deep' })",
              properties: {
                prop: {
                  type: 'string',
                },
                requiredProp: {
                  type: 'string',
                },
              },
              additionalProperties: false,
            },
          });
          expectValidJsonSchema(jsonSchema);
        });

        it('properly handles AJV keywords in property decorator', () => {
          @model()
          class TestModel {
            @property({
              type: 'string',
              required: true,
              index: {unique: true},
              jsonSchema: {
                format: 'email',
                maxLength: 50,
                minLength: 5,
              },
            })
            email: string;

            @property({
              type: 'string',
              required: true,
              jsonSchema: {
                pattern: '(a|b|c)',
              },
            })
            type: string;
          }

          const jsonSchema = modelToJsonSchema(TestModel);
          expect(jsonSchema.properties).to.eql({
            email: {
              type: 'string',
              format: 'email',
              maxLength: 50,
              minLength: 5,
            },
            type: {
              type: 'string',
              pattern: '(a|b|c)',
            },
          });
        });

        it('properly converts decorated custom array type with a resolver', () => {
          @model()
          class Address {
            @property()
            city: string;
          }

          @model()
          class TestModel {
            @property.array(() => Address)
            addresses: Address[];
          }

          const jsonSchema = modelToJsonSchema(TestModel);
          expect(jsonSchema.properties).to.deepEqual({
            addresses: {
              type: 'array',
              items: {$ref: '#/definitions/Address'},
            },
          });
          expect(jsonSchema.definitions).to.deepEqual({
            Address: {
              title: 'Address',
              type: 'object',
              properties: {
                city: {
                  type: 'string',
                },
              },
              additionalProperties: false,
            },
          });
          expectValidJsonSchema(jsonSchema);
        });

        it('properly converts models with hasMany/belongsTo relation', () => {
          @model()
          class Order extends Entity {
            @property({id: true})
            id: number;

            @belongsTo(() => Customer)
            customerId: number;
          }

          @model()
          class Customer extends Entity {
            @property({id: true})
            id: number;

            @hasMany(() => Order)
            orders: Order[];
          }

          const orderSchema = modelToJsonSchema(Order);
          const customerSchema = modelToJsonSchema(Customer);

          expectValidJsonSchema(customerSchema);
          expectValidJsonSchema(orderSchema);

          expect(orderSchema.properties).to.deepEqual({
            id: {type: 'number'},
            customerId: {type: 'number'},
          });
          expect(customerSchema.properties).to.deepEqual({
            id: {type: 'number'},
          });
          expect(customerSchema.properties).to.not.containDeep({
            orders: {
              type: 'array',
              items: {$ref: '#/definitions/Order'},
            },
          });
          expect(customerSchema.definitions).to.not.containEql({
            Order: {
              title: 'Order',
              properties: {
                id: {
                  type: 'number',
                },
                customerId: {type: 'number'},
              },
              additionalProperties: false,
            },
          });
        });

        it('creates definitions only at the root level of the schema', () => {
          @model()
          class CustomTypeFoo {
            @property()
            prop: string;
          }

          @model()
          class CustomTypeBar {
            @property.array(CustomTypeFoo)
            prop: CustomTypeFoo[];
          }

          @model()
          class TestModel {
            @property()
            cusBar: CustomTypeBar;
          }

          const jsonSchema = modelToJsonSchema(TestModel);
          const schemaProps = jsonSchema.properties;
          const schemaDefs = jsonSchema.definitions;
          expect(schemaProps).to.deepEqual({
            cusBar: {
              $ref: '#/definitions/CustomTypeBar',
            },
          });
          expect(schemaDefs).to.deepEqual({
            CustomTypeFoo: {
              title: 'CustomTypeFoo',
              type: 'object',
              properties: {
                prop: {
                  type: 'string',
                },
              },
              additionalProperties: false,
            },
            CustomTypeBar: {
              title: 'CustomTypeBar',
              type: 'object',
              properties: {
                prop: {
                  type: 'array',
                  items: {
                    $ref: '#/definitions/CustomTypeFoo',
                  },
                },
              },
              additionalProperties: false,
            },
          });
          expectValidJsonSchema(jsonSchema);
        });
      });
    });

    context('model conversion', () => {
      @model()
      class Category {
        @property.array(() => Product)
        products?: Product[];
      }

      @model()
      class Product {
        @property(() => Category)
        category?: Category;
      }

      const expectedSchema = {
        title: 'Category',
        type: 'object',
        properties: {
          products: {
            type: 'array',
            items: {$ref: '#/definitions/Product'},
          },
        },
        additionalProperties: false,
        definitions: {
          Product: {
            title: 'Product',
            type: 'object',
            properties: {
              category: {
                $ref: '#/definitions/Category',
              },
            },
            additionalProperties: false,
          },
        },
      };

      it('handles circular references', () => {
        const schema = modelToJsonSchema(Category);
        expect(schema).to.deepEqual(expectedSchema);
      });
    });

    context('additionalProperties', () => {
      it('assumes "strict: true" when not set', () => {
        @model()
        class DefaultModel {}

        const schema = modelToJsonSchema(DefaultModel);
        expect(schema).to.containDeep({
          additionalProperties: false,
        });
      });

      it('respects model setting "strict: true"', () => {
        @model({settings: {strict: true}})
        class StrictModel {}

        const schema = modelToJsonSchema(StrictModel);
        expect(schema).to.containDeep({
          additionalProperties: false,
        });
      });

      it('respects model setting "strict: false"', () => {
        @model({settings: {strict: false}})
        class FreeFormModel {}

        const schema = modelToJsonSchema(FreeFormModel);
        expect(schema).to.containDeep({
          additionalProperties: true,
        });
      });
    });

    it('uses title from model metadata instead of model name', () => {
      @model({title: 'MyCustomer'})
      class Customer {}

      const schema = modelToJsonSchema(Customer, {
        // trigger build of a custom title
        partial: true,
      });

      expect(schema.title).to.equal('MyCustomerPartial');
    });

    it('uses title from options instead of model name and computed suffix', () => {
      @model({title: 'ShouldBeIgnored'})
      class TestModel {
        @property()
        id: string;
      }

      const schema = modelToJsonSchema(TestModel, {
        title: 'NewTestModel',
        partial: true,
        exclude: ['id'],
      });

      expect(schema.title).to.equal('NewTestModel');
    });
  });

  describe('getJsonSchema', () => {
    it('gets cached JSON schema if one exists', () => {
      @model()
      class TestModel {
        @property()
        foo: number;
      }

      const cachedSchema: JsonSchema = {
        properties: {
          cachedProperty: {
            type: 'string',
          },
        },
      };
      MetadataInspector.defineMetadata(
        JSON_SCHEMA_KEY,
        {modelOnly: cachedSchema},
        TestModel,
      );
      const jsonSchema = getJsonSchema(TestModel);
      expect(jsonSchema).to.eql(cachedSchema);
    });
    it('creates JSON schema if one does not already exist', () => {
      @model()
      class NewModel {
        @property()
        newProperty: string;
      }

      const jsonSchema = getJsonSchema(NewModel);
      expect(jsonSchema.properties).to.deepEqual({
        newProperty: {
          type: 'string',
        },
      });
    });
    it('does not pollute the JSON schema options', () => {
      @model()
      class Category {
        @property()
        name: string;
      }

      const JSON_SCHEMA_OPTIONS = {};
      getJsonSchema(Category, JSON_SCHEMA_OPTIONS);
      expect(JSON_SCHEMA_OPTIONS).to.be.empty();
    });
    context('circular reference', () => {
      @model()
      class Category {
        @property.array(() => Product)
        products?: Product[];
      }

      @model()
      class Product {
        @property(() => Category)
        category?: Category;
      }

      const expectedSchemaForCategory = {
        title: 'Category',
        type: 'object',
        properties: {
          products: {
            type: 'array',
            items: {$ref: '#/definitions/Product'},
          },
        },
        additionalProperties: false,
        definitions: {
          Product: {
            title: 'Product',
            type: 'object',
            properties: {
              category: {
                $ref: '#/definitions/Category',
              },
            },
            additionalProperties: false,
          },
        },
      };

      it('generates the schema without running into infinite loop', () => {
        const schema = getJsonSchema(Category);
        expect(schema).to.deepEqual(expectedSchemaForCategory);
      });
    });

    it('converts HasMany and BelongsTo relation links', () => {
      @model()
      class Product extends Entity {
        @property({id: true})
        id: number;

        @belongsTo(() => Category)
        categoryId: number;
      }

      @model()
      class Category extends Entity {
        @property({id: true})
        id: number;

        @hasMany(() => Product)
        products?: Product[];
      }

      const expectedSchema: JsonSchema = {
        definitions: {
          Product: {
            title: 'Product',
            type: 'object',
            properties: {
              id: {type: 'number'},
              categoryId: {type: 'number'},
            },
            additionalProperties: false,
          },
        },
        properties: {
          id: {type: 'number'},
          products: {
            type: 'array',
            items: {
              $ref: '#/definitions/Product',
            },
          },
        },
        additionalProperties: false,
        title: 'CategoryWithRelations',
        type: 'object',
        description:
          `(tsType: CategoryWithRelations, ` +
          `schemaOptions: { includeRelations: true })`,
      };
      const jsonSchema = getJsonSchema(Category, {includeRelations: true});
      expect(jsonSchema).to.deepEqual(expectedSchema);
    });

    it('converts relation links when no other properties there', () => {
      @model()
      class Product extends Entity {
        @property({id: true})
        id: number;

        @belongsTo(() => CategoryWithoutProp)
        categoryId: number;
      }

      @model()
      class CategoryWithoutProp extends Entity {
        @hasMany(() => Product)
        products?: Product[];
      }
      const expectedSchema: JsonSchema = {
        definitions: {
          Product: {
            title: 'Product',
            type: 'object',
            properties: {
              id: {type: 'number'},
              categoryId: {type: 'number'},
            },
            additionalProperties: false,
          },
        },
        properties: {
          products: {
            type: 'array',
            items: {$ref: '#/definitions/Product'},
          },
        },
        additionalProperties: false,
        title: 'CategoryWithoutPropWithRelations',
        type: 'object',
        description:
          `(tsType: CategoryWithoutPropWithRelations, ` +
          `schemaOptions: { includeRelations: true })`,
      };

      // To check for case when there are no other properties than relational
      const jsonSchemaWithoutProp = getJsonSchema(CategoryWithoutProp, {
        includeRelations: true,
      });
      expect(jsonSchemaWithoutProp).to.deepEqual(expectedSchema);
    });

    it('does not produce circular $ref chains for bidirectional relations', () => {
      @model()
      class Order extends Entity {
        @property({id: true})
        id: number;

        @belongsTo(() => Customer)
        customerId: number;
      }

      @model()
      class Customer extends Entity {
        @property({id: true})
        id: number;

        @hasMany(() => Order)
        orders?: Order[];
      }

      const schema = getJsonSchema(Customer, {includeRelations: true});

      // orders items should reference plain Order, not OrderWithRelations
      expect(schema.properties).to.containDeep({
        orders: {
          type: 'array',
          items: {$ref: '#/definitions/Order'},
        },
      });

      // The Order definition should be plain — no nested definitions,
      // no customer navigational property
      const orderDef = schema.definitions?.Order as JsonSchema;
      expect(orderDef).to.be.ok();
      expect(orderDef.definitions).to.be.undefined();
      expect(orderDef.properties).to.not.have.property('customer');

      // No WithRelations keys should appear in definitions
      const defKeys = Object.keys(schema.definitions ?? {});
      for (const key of defKeys) {
        expect(key).to.not.match(
          /WithRelations/,
          `definitions should not contain WithRelations keys, found: ${key}`,
        );
      }
    });

    it('gets cached JSON schema with relation links if one exists', () => {
      @model()
      class Product extends Entity {
        @property({id: true})
        id: number;

        @belongsTo(() => Category)
        categoryId: number;
      }

      @model()
      class Category extends Entity {
        @property({id: true})
        id: number;

        @hasMany(() => Product)
        products?: Product[];
      }

      const cachedSchema: JsonSchema = {
        definitions: {
          ProductWithRelations: {
            title: 'ProductWithRelations',
            properties: {
              id: {type: 'number'},
              categoryId: {type: 'number'},
              category: {$ref: '#/definitions/CategoryWithRelations'},
            },
            additionalProperties: false,
          },
        },
        properties: {
          id: {type: 'number'},
          cachedProp: {type: 'string'},
          products: {
            type: 'array',
            items: {$ref: '#/definitions/ProductWithRelations'},
          },
        },
        additionalProperties: false,
        title: 'CategoryWithRelations',
      };
      MetadataInspector.defineMetadata(
        JSON_SCHEMA_KEY,
        {modelWithRelations: cachedSchema},
        Category,
      );
      const jsonSchema = getJsonSchema(Category, {includeRelations: true});
      expect(jsonSchema).to.eql(cachedSchema);
    });

    it('updates same cache with new key if one exists for model', () => {
      @model()
      class Product extends Entity {
        @property({id: true})
        id: number;

        @belongsTo(() => Category)
        categoryId: number;
      }

      @model()
      class Category extends Entity {
        @property({id: true})
        id: number;

        @hasMany(() => Product)
        products?: Product[];
      }

      const cachedSchema: JsonSchema = {
        definitions: {
          ProductWithRelations: {
            title: 'ProductWithRelations',
            type: 'object',
            properties: {
              id: {type: 'number'},
              categoryId: {type: 'number'},
              category: {$ref: '#/definitions/CategoryWithRelations'},
            },
            additionalProperties: false,
          },
        },
        properties: {
          id: {type: 'number'},
          cachedProp: {type: 'string'},
          products: {
            type: 'array',
            items: {$ref: '#/definitions/ProductWithRelations'},
          },
        },
        additionalProperties: false,
        title: 'CategoryWithRelations',
        type: 'object',
      };
      MetadataInspector.defineMetadata(
        JSON_SCHEMA_KEY,
        {modelWithRelations: cachedSchema},
        Category,
      );
      const jsonSchema = getJsonSchema(Category);
      // Make sure it's not pulling the withrelations key
      expect(jsonSchema).to.not.eql(cachedSchema);
      expect(jsonSchema).to.eql({
        properties: {
          id: {type: 'number'},
        },
        additionalProperties: false,
        title: 'Category',
        type: 'object',
      });
    });

    it('emits all properties as optional when the option "partial" is set', () => {
      @model()
      class Product extends Entity {
        @property({id: true, required: true})
        id: number;

        @property({required: true})
        name: string;

        @property()
        optionalDescription: string;
      }

      const originalSchema = getJsonSchema(Product);
      expect(originalSchema.required).to.deepEqual(['id', 'name']);
      expect(originalSchema.title).to.equal('Product');

      const partialSchema = getJsonSchema(Product, {partial: true});
      expect(partialSchema.required).to.equal(undefined);
      expect(partialSchema.title).to.equal('ProductPartial');
    });

    context('exclude properties when option "exclude" is set', () => {
      @model()
      class Product extends Entity {
        @property({id: true, required: true})
        id: number;

        @property()
        name: string;

        @property()
        description: string;
      }

      it('excludes one property when the option "exclude" is set to exclude one property', () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.properties).to.deepEqual({
          id: {type: 'number'},
          name: {type: 'string'},
          description: {type: 'string'},
        });
        expect(originalSchema.title).to.equal('Product');

        const excludeIdSchema = getJsonSchema(Product, {exclude: ['id']});
        expect(excludeIdSchema).to.deepEqual({
          title: 'ProductExcluding_id_',
          type: 'object',
          properties: {
            name: {type: 'string'},
            description: {type: 'string'},
          },
          additionalProperties: false,
          description:
            `(tsType: Omit<Product, 'id'>, ` +
            `schemaOptions: { exclude: [ 'id' ] })`,
        });
      });

      it('excludes multiple properties when the option "exclude" is set to exclude multiple properties', () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.properties).to.deepEqual({
          id: {type: 'number'},
          name: {type: 'string'},
          description: {type: 'string'},
        });
        expect(originalSchema.title).to.equal('Product');

        const excludeIdAndNameSchema = getJsonSchema(Product, {
          exclude: ['id', 'name'],
        });
        expect(excludeIdAndNameSchema).to.deepEqual({
          title: 'ProductExcluding_id-name_',
          type: 'object',
          properties: {
            description: {type: 'string'},
          },
          additionalProperties: false,
          description:
            `(tsType: Omit<Product, 'id' | 'name'>, ` +
            `schemaOptions: { exclude: [ 'id', 'name' ] })`,
        });
      });

      it(`doesn't exclude properties when the option "exclude" is set to exclude no properties`, () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.properties).to.deepEqual({
          id: {type: 'number'},
          name: {type: 'string'},
          description: {type: 'string'},
        });
        expect(originalSchema.title).to.equal('Product');

        const excludeNothingSchema = getJsonSchema(Product, {exclude: []});
        expect(excludeNothingSchema.properties).to.deepEqual({
          id: {type: 'number'},
          name: {type: 'string'},
          description: {type: 'string'},
        });
        expect(excludeNothingSchema.title).to.equal('Product');
      });
    });

    context('optional properties when option "optional" is set', () => {
      @model()
      class Product extends Entity {
        @property({id: true, required: true})
        id: number;

        @property({required: true})
        name: string;

        @property()
        description: string;
      }

      it('makes one property optional when the option "optional" includes one property', () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.required).to.deepEqual(['id', 'name']);
        expect(originalSchema.title).to.equal('Product');

        const optionalIdSchema = getJsonSchema(Product, {optional: ['id']});
        expect(optionalIdSchema.required).to.deepEqual(['name']);
        expect(optionalIdSchema.title).to.equal('ProductOptional_id_');
        expect(optionalIdSchema.description).to.endWith(
          `(tsType: @loopback/repository-json-schema#Optional<Product, 'id'>, ` +
            `schemaOptions: { optional: [ 'id' ] })`,
        );
      });

      it('makes multiple properties optional when the option "optional" includes multiple properties', () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.required).to.deepEqual(['id', 'name']);
        expect(originalSchema.title).to.equal('Product');

        const optionalIdAndNameSchema = getJsonSchema(Product, {
          optional: ['id', 'name'],
        });
        expect(optionalIdAndNameSchema.required).to.equal(undefined);
        expect(optionalIdAndNameSchema.title).to.equal(
          'ProductOptional_id-name_',
        );
        expect(optionalIdAndNameSchema.description).to.endWith(
          `(tsType: @loopback/repository-json-schema#Optional<Product, 'id' | 'name'>, ` +
            `schemaOptions: { optional: [ 'id', 'name' ] })`,
        );
      });

      it(`doesn't make properties optional when the option "optional" includes no properties`, () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.required).to.deepEqual(['id', 'name']);
        expect(originalSchema.title).to.equal('Product');

        const optionalNothingSchema = getJsonSchema(Product, {optional: []});
        expect(optionalNothingSchema.required).to.deepEqual(['id', 'name']);
        expect(optionalNothingSchema.title).to.equal('Product');
      });

      it('overrides "partial" option when "optional" option is set', () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.required).to.deepEqual(['id', 'name']);
        expect(originalSchema.title).to.equal('Product');

        let optionalNameSchema = getJsonSchema(Product, {
          partial: true,
          optional: ['name'],
        });
        expect(optionalNameSchema.required).to.deepEqual(['id']);
        expect(optionalNameSchema.title).to.equal('ProductOptional_name_');
        expect(optionalNameSchema.description).to.endWith(
          `(tsType: @loopback/repository-json-schema#Optional<Product, 'name'>,` +
            ` schemaOptions: { optional: [ 'name' ] })`,
        );

        optionalNameSchema = getJsonSchema(Product, {
          partial: false,
          optional: ['name'],
        });
        expect(optionalNameSchema.required).to.deepEqual(['id']);
        expect(optionalNameSchema.title).to.equal('ProductOptional_name_');
        expect(optionalNameSchema.description).to.endWith(
          `(tsType: @loopback/repository-json-schema#Optional<Product, 'name'>, ` +
            `schemaOptions: { optional: [ 'name' ] })`,
        );
      });

      it('uses "partial" option, if provided, when "optional" option is set but empty', () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.required).to.deepEqual(['id', 'name']);
        expect(originalSchema.title).to.equal('Product');

        const optionalNameSchema = getJsonSchema(Product, {
          partial: true,
          optional: [],
        });
        expect(optionalNameSchema.required).to.equal(undefined);
        expect(optionalNameSchema.title).to.equal('ProductPartial');
      });

      it('can work with "optional" and "exclude" options together', () => {
        const originalSchema = getJsonSchema(Product);
        expect(originalSchema.required).to.deepEqual(['id', 'name']);
        expect(originalSchema.title).to.equal('Product');

        const bothOptionsSchema = getJsonSchema(Product, {
          exclude: ['id'],
          optional: ['name'],
        });
        expect(bothOptionsSchema.title).to.equal(
          'ProductOptional_name_Excluding_id_',
        );
        expect(bothOptionsSchema.description).to.endWith(
          `(tsType: @loopback/repository-json-schema#` +
            `Optional<Omit<Product, 'id'>, 'name'>, ` +
            `schemaOptions: { exclude: [ 'id' ], optional: [ 'name' ] })`,
        );
      });
    });

    it('creates new cache entry for each custom title', () => {
      @model()
      class TestModel {}

      // populate the cache
      getJsonSchema(TestModel, {title: 'First'});
      getJsonSchema(TestModel, {title: 'Second'});

      // obtain cached instances & verify the title
      const schema1 = getJsonSchema(TestModel, {title: 'First'});
      expect(schema1.title).to.equal('First');

      const schema2 = getJsonSchema(TestModel, {title: 'Second'});
      expect(schema2.title).to.equal('Second');
    });

    context('cache key collisions', () => {
      it('keeps colliding schemas distinct and preserves the first legacy alias', () => {
        @model({title: 'Product'})
        class Product extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;
        }

        @model({title: 'Product'})
        class ReverseProduct extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;
        }

        const customTitleSchema = getJsonSchema(Product, {
          title: 'ProductPartial',
        });
        const partialSchema = getJsonSchema(Product, {
          title: 'Product',
          partial: true,
        });

        expect(customTitleSchema).to.not.equal(partialSchema);
        expect(customTitleSchema.title).to.equal('ProductPartial');
        expect(customTitleSchema.required).to.deepEqual(['id', 'name']);
        expect(partialSchema.title).to.equal('Product');
        expect(partialSchema.required).to.be.undefined();
        expect(getJsonSchema(Product, {title: 'ProductPartial'})).to.equal(
          customTitleSchema,
        );
        expect(
          getJsonSchema(Product, {title: 'Product', partial: true}),
        ).to.equal(partialSchema);

        const reversePartialSchema = getJsonSchema(ReverseProduct, {
          title: 'Product',
          partial: true,
        });
        const reverseCustomTitleSchema = getJsonSchema(ReverseProduct, {
          title: 'ProductPartial',
        });

        expect(reversePartialSchema.title).to.equal('Product');
        expect(reversePartialSchema.required).to.be.undefined();
        expect(reverseCustomTitleSchema.title).to.equal('ProductPartial');
        expect(reverseCustomTitleSchema.required).to.deepEqual(['id', 'name']);
        expect(
          getJsonSchema(ReverseProduct, {
            title: 'Product',
            partial: true,
          }),
        ).to.equal(reversePartialSchema);
        expect(
          getJsonSchema(ReverseProduct, {title: 'ProductPartial'}),
        ).to.equal(reverseCustomTitleSchema);

        const productMetadata = MetadataInspector.getClassMetadata(
          JSON_SCHEMA_KEY,
          Product,
          {ownMetadataOnly: true},
        );
        const reverseProductMetadata = MetadataInspector.getClassMetadata(
          JSON_SCHEMA_KEY,
          ReverseProduct,
          {ownMetadataOnly: true},
        );
        expect(productMetadata?.modelProductPartial).to.equal(
          customTitleSchema,
        );
        expect(reverseProductMetadata?.modelProductPartial).to.equal(
          reversePartialSchema,
        );
      });

      it('respects replacement of the owning legacy metadata entry', () => {
        @model({title: 'Product'})
        class Product extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;
        }

        const ownerSchema = getJsonSchema(Product, {
          title: 'ProductPartial',
        });
        const collidingSchema = getJsonSchema(Product, {
          title: 'Product',
          partial: true,
        });
        const metadata = MetadataInspector.getClassMetadata(
          JSON_SCHEMA_KEY,
          Product,
          {ownMetadataOnly: true},
        );
        if (!metadata) throw new Error('Expected JSON schema metadata');

        const replacementSchema: JsonSchema = {title: 'ReplacementProduct'};
        metadata.modelProductPartial = replacementSchema;

        expect(getJsonSchema(Product, {title: 'ProductPartial'})).to.equal(
          replacementSchema,
        );
        expect(getJsonSchema(Product, {title: 'ProductPartial'})).to.equal(
          replacementSchema,
        );
        expect(ownerSchema).to.not.equal(replacementSchema);
        expect(
          getJsonSchema(Product, {title: 'Product', partial: true}),
        ).to.equal(collidingSchema);

        const replacementAfterMapChange: JsonSchema = {
          title: 'ReplacementAfterMapChange',
        };
        MetadataInspector.defineMetadata(
          JSON_SCHEMA_KEY,
          {modelProductPartial: replacementAfterMapChange},
          Product,
        );
        expect(getJsonSchema(Product, {title: 'ProductPartial'})).to.equal(
          replacementAfterMapChange,
        );

        const regeneratedCollidingSchema = getJsonSchema(Product, {
          title: 'Product',
          partial: true,
        });
        expect(regeneratedCollidingSchema).to.not.equal(
          replacementAfterMapChange,
        );
        expect(regeneratedCollidingSchema.title).to.equal('Product');
        expect(regeneratedCollidingSchema.required).to.be.undefined();
        expect(
          getJsonSchema(Product, {title: 'Product', partial: true}),
        ).to.equal(regeneratedCollidingSchema);
      });

      it('regenerates an owning schema after its legacy metadata entry is deleted', () => {
        @model({title: 'Product'})
        class Product extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;
        }

        const originalSchema = getJsonSchema(Product, {
          title: 'ProductPartial',
        });
        const collidingSchema = getJsonSchema(Product, {
          title: 'Product',
          partial: true,
        });
        const metadata = MetadataInspector.getClassMetadata(
          JSON_SCHEMA_KEY,
          Product,
          {ownMetadataOnly: true},
        );
        if (!metadata) throw new Error('Expected JSON schema metadata');
        expect(metadata.modelProductPartial).to.equal(originalSchema);

        delete metadata.modelProductPartial;
        expect(metadata).to.not.have.property('modelProductPartial');

        const regeneratedSchema = getJsonSchema(Product, {
          title: 'ProductPartial',
        });

        expect(regeneratedSchema).to.not.equal(originalSchema);
        expect(metadata.modelProductPartial).to.equal(regeneratedSchema);
        expect(getJsonSchema(Product, {title: 'ProductPartial'})).to.equal(
          regeneratedSchema,
        );
        expect(
          getJsonSchema(Product, {title: 'Product', partial: true}),
        ).to.equal(collidingSchema);

        expect(
          Reflector.deleteMetadata(JSON_SCHEMA_KEY.key, Product),
        ).to.be.true();
        expect(
          MetadataInspector.getClassMetadata(JSON_SCHEMA_KEY, Product, {
            ownMetadataOnly: true,
          }),
        ).to.be.undefined();

        const regeneratedCollidingSchema = getJsonSchema(Product, {
          title: 'Product',
          partial: true,
        });
        const resetMetadata = MetadataInspector.getClassMetadata(
          JSON_SCHEMA_KEY,
          Product,
          {ownMetadataOnly: true},
        );
        if (!resetMetadata) throw new Error('Expected JSON schema metadata');

        expect(regeneratedCollidingSchema).to.not.equal(collidingSchema);
        expect(regeneratedCollidingSchema.title).to.equal('Product');
        expect(regeneratedCollidingSchema.required).to.be.undefined();
        expect(resetMetadata.modelProductPartial).to.equal(
          regeneratedCollidingSchema,
        );

        const regeneratedOwnerSchema = getJsonSchema(Product, {
          title: 'ProductPartial',
        });
        expect(regeneratedOwnerSchema).to.not.equal(originalSchema);
        expect(regeneratedOwnerSchema.title).to.equal('ProductPartial');
        expect(regeneratedOwnerSchema.required).to.deepEqual(['id', 'name']);
        expect(resetMetadata.modelProductPartial).to.equal(
          regeneratedCollidingSchema,
        );
        expect(getJsonSchema(Product, {title: 'ProductPartial'})).to.equal(
          regeneratedOwnerSchema,
        );
        expect(
          getJsonSchema(Product, {title: 'Product', partial: true}),
        ).to.equal(regeneratedCollidingSchema);
      });

      it('keeps custom-title and optional schemas distinct', () => {
        @model()
        class Product extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;
        }

        const customTitleSchema = getJsonSchema(Product, {
          title: 'ProductOptional_name_',
        });
        const optionalSchema = getJsonSchema(Product, {
          title: 'Product',
          optional: ['name'],
        });

        expect(customTitleSchema).to.not.equal(optionalSchema);
        expect(customTitleSchema.title).to.equal('ProductOptional_name_');
        expect(customTitleSchema.required).to.deepEqual(['id', 'name']);
        expect(optionalSchema.title).to.equal('Product');
        expect(optionalSchema.required).to.deepEqual(['id']);
      });

      it('keeps custom-title and excluded-property schemas distinct', () => {
        @model()
        class Product extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;
        }

        const customTitleSchema = getJsonSchema(Product, {
          title: 'ProductExcluding_id_',
        });
        const excludedSchema = getJsonSchema(Product, {
          title: 'Product',
          exclude: ['id'],
        });

        expect(customTitleSchema).to.not.equal(excludedSchema);
        expect(customTitleSchema.properties).to.have.property('id');
        expect(excludedSchema.properties).to.not.have.property('id');
        expect(excludedSchema.properties).to.have.property('name');
      });

      it('keeps custom-title and relation-inclusive schemas distinct', () => {
        @model()
        class Item extends Entity {
          @property({id: true})
          id: number;
        }

        @model()
        class Product extends Entity {
          @property({id: true})
          id: number;

          @hasMany(() => Item)
          items?: Item[];
        }

        const customTitleSchema = getJsonSchema(Product, {
          title: 'ProductWithRelations',
        });
        const relationsSchema = getJsonSchema(Product, {
          title: 'Product',
          includeRelations: true,
        });

        expect(customTitleSchema).to.not.equal(relationsSchema);
        expect(customTitleSchema.title).to.equal('ProductWithRelations');
        expect(customTitleSchema.properties).to.not.have.property('items');
        expect(relationsSchema.title).to.equal('Product');
        expect(relationsSchema.properties).to.have.property('items');
      });

      it('distinguishes shallow and deep partial schemas', () => {
        @model()
        class Address {
          @property({required: true})
          street: string;
        }

        @model()
        class Product {
          @property({required: true})
          address: Address;
        }

        const shallowPartialSchema = getJsonSchema(Product, {partial: true});
        const deepPartialSchema = getJsonSchema(Product, {partial: 'deep'});
        const shallowAddressSchema = shallowPartialSchema.definitions
          ?.Address as JsonSchema;
        const deepAddressSchema = deepPartialSchema.definitions
          ?.AddressPartial as JsonSchema;

        expect(shallowPartialSchema).to.not.equal(deepPartialSchema);
        expect(shallowAddressSchema.required).to.deepEqual(['street']);
        expect(deepAddressSchema.required).to.be.undefined();
        expect(getJsonSchema(Product, {partial: true})).to.equal(
          shallowPartialSchema,
        );
        expect(getJsonSchema(Product, {partial: 'deep'})).to.equal(
          deepPartialSchema,
        );
      });

      it('reuses cached nested schemas and preserves recursive traversal', () => {
        @model()
        class Node {
          @property({required: true})
          name: string;

          @property(() => Node)
          next?: Node;
        }

        @model()
        class Tree {
          @property(() => Node)
          root: Node;
        }

        const treeSchema = getJsonSchema(Tree, {partial: 'deep'});
        const nodeSchema = getJsonSchema(Node, {partial: 'deep'});

        expect(treeSchema.definitions?.NodePartial).to.equal(nodeSchema);
        expect(nodeSchema.properties?.next).to.deepEqual({
          $ref: '#/definitions/NodePartial',
        });
        expect(getJsonSchema(Tree, {partial: 'deep'})).to.equal(treeSchema);
        expect(getJsonSchema(Node, {partial: 'deep'})).to.equal(nodeSchema);
      });

      it('preserves property-name boundaries in optional and exclude arrays', () => {
        @model()
        class Product {
          @property({required: true})
          // eslint-disable-next-line @typescript-eslint/naming-convention
          'a-b': string;

          @property({required: true})
          a: string;

          @property({required: true})
          b: string;
        }

        const excludeHyphenated = getJsonSchema(Product, {
          exclude: ['a-b'],
        });
        const excludeTwoProperties = getJsonSchema(Product, {
          exclude: ['a', 'b'],
        });
        expect(excludeHyphenated.properties).to.not.have.property('a-b');
        expect(excludeHyphenated.properties).to.have.property('a');
        expect(excludeHyphenated.properties).to.have.property('b');
        expect(excludeTwoProperties.properties).to.have.property('a-b');
        expect(excludeTwoProperties.properties).to.not.have.property('a');
        expect(excludeTwoProperties.properties).to.not.have.property('b');

        const optionalHyphenated = getJsonSchema(Product, {
          optional: ['a-b'],
        });
        const optionalTwoProperties = getJsonSchema(Product, {
          optional: ['a', 'b'],
        });
        expect(optionalHyphenated.required).to.deepEqual(['a', 'b']);
        expect(optionalTwoProperties.required).to.deepEqual(['a-b']);
      });

      it('normalizes option property order and preserves array order', () => {
        @model()
        class Item extends Entity {
          @property({id: true})
          id: number;
        }

        @model()
        class Product extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;

          @hasMany(() => Item)
          items?: Item[];
        }

        const firstSchema = getJsonSchema(Product, {
          partial: true,
          includeRelations: true,
        });
        expect(
          getJsonSchema(Product, {
            includeRelations: true,
            partial: true,
          }),
        ).to.equal(firstSchema);

        const firstCombinedSchema = getJsonSchema(Product, {
          title: 'OrderedProduct',
          exclude: ['id'],
          optional: ['name'],
          includeRelations: true,
          partial: true,
        });
        expect(
          getJsonSchema(Product, {
            partial: true,
            includeRelations: true,
            optional: ['name'],
            exclude: ['id'],
            title: 'OrderedProduct',
          }),
        ).to.equal(firstCombinedSchema);

        const excludeIdName = getJsonSchema(Product, {
          exclude: ['id', 'name'],
        });
        const excludeNameId = getJsonSchema(Product, {
          exclude: ['name', 'id'],
        });
        expect(excludeIdName).to.not.equal(excludeNameId);
        expect(excludeIdName.description).to.endWith(
          "schemaOptions: { exclude: [ 'id', 'name' ] })",
        );
        expect(excludeNameId.description).to.endWith(
          "schemaOptions: { exclude: [ 'name', 'id' ] })",
        );

        const optionalIdName = getJsonSchema(Product, {
          optional: ['id', 'name'],
        });
        const optionalNameId = getJsonSchema(Product, {
          optional: ['name', 'id'],
        });
        expect(optionalIdName).to.not.equal(optionalNameId);
        expect(optionalIdName.title).to.equal('ProductOptional_id-name_');
        expect(optionalNameId.title).to.equal('ProductOptional_name-id_');
        expect(optionalIdName.description).to.endWith(
          "schemaOptions: { optional: [ 'id', 'name' ] })",
        );
        expect(optionalNameId.description).to.endWith(
          "schemaOptions: { optional: [ 'name', 'id' ] })",
        );
      });

      it('preserves cache reuse for empty arrays with partial and relations', () => {
        @model()
        class Item extends Entity {
          @property({id: true})
          id: number;
        }

        @model()
        class Product extends Entity {
          @property({id: true})
          id: number;

          @hasMany(() => Item)
          items?: Item[];
        }

        const emptyOptional = getJsonSchema(Product, {optional: []});
        expect(getJsonSchema(Product, {exclude: []})).to.equal(emptyOptional);

        const partialWithEmptyExclude = getJsonSchema(Product, {
          partial: true,
          exclude: [],
          includeRelations: true,
        });
        expect(
          getJsonSchema(Product, {
            includeRelations: true,
            optional: [],
            partial: true,
          }),
        ).to.equal(partialWithEmptyExclude);

        @model()
        class ReverseProduct extends Entity {
          @property({id: true})
          id: number;

          @hasMany(() => Item)
          items?: Item[];
        }

        const emptyExclude = getJsonSchema(ReverseProduct, {exclude: []});
        expect(getJsonSchema(ReverseProduct, {optional: []})).to.equal(
          emptyExclude,
        );
        const partialWithEmptyOptional = getJsonSchema(ReverseProduct, {
          optional: [],
          includeRelations: true,
          partial: true,
        });
        expect(
          getJsonSchema(ReverseProduct, {
            partial: true,
            exclude: [],
            includeRelations: true,
          }),
        ).to.equal(partialWithEmptyOptional);
      });

      it('preserves partial false cache reuse and first-generated descriptions', () => {
        @model()
        class ForwardProduct extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;
        }

        const generatedWithPartial = getJsonSchema(ForwardProduct, {
          partial: true,
          optional: ['name'],
        });
        expect(generatedWithPartial.description).to.endWith(
          "schemaOptions: { optional: [ 'name' ] })",
        );
        expect(
          getJsonSchema(ForwardProduct, {
            partial: false,
            optional: ['name'],
          }),
        ).to.equal(generatedWithPartial);
        expect(getJsonSchema(ForwardProduct, {optional: ['name']})).to.equal(
          generatedWithPartial,
        );

        @model()
        class ReverseProduct extends Entity {
          @property({required: true})
          id: number;

          @property({required: true})
          name: string;
        }

        const generatedWithPartialFalse = getJsonSchema(ReverseProduct, {
          partial: false,
          optional: ['name'],
        });
        expect(generatedWithPartialFalse.description).to.endWith(
          "schemaOptions: { partial: false, optional: [ 'name' ] })",
        );
        expect(
          getJsonSchema(ReverseProduct, {
            partial: true,
            optional: ['name'],
          }),
        ).to.equal(generatedWithPartialFalse);
        expect(getJsonSchema(ReverseProduct, {optional: ['name']})).to.equal(
          generatedWithPartialFalse,
        );

        const explicitFalse = getJsonSchema(ReverseProduct, {
          partial: false,
        });
        expect(explicitFalse.required).to.deepEqual(['id', 'name']);
        expect(explicitFalse.description).to.endWith(
          'schemaOptions: { partial: false })',
        );
      });

      it('keeps legacy metadata entries for existing cache consumers', () => {
        @model()
        class Product extends Entity {
          @property({id: true})
          id: number;

          @property({required: true})
          name: string;
        }

        const modelOnly = getJsonSchema(Product);
        const partial = getJsonSchema(Product, {partial: true});
        const optional = getJsonSchema(Product, {optional: ['name']});
        const excluded = getJsonSchema(Product, {exclude: ['id']});
        const withRelations = getJsonSchema(Product, {
          includeRelations: true,
        });
        const customTitle = getJsonSchema(Product, {title: 'CustomProduct'});
        const metadata = MetadataInspector.getClassMetadata(
          JSON_SCHEMA_KEY,
          Product,
          {ownMetadataOnly: true},
        );

        expect(metadata?.modelOnly).to.equal(modelOnly);
        expect(metadata?.modelPartial).to.equal(partial);
        expect(metadata?.modelOptional_name_).to.equal(optional);
        expect(metadata?.modelExcluding_id_).to.equal(excluded);
        expect(metadata?.modelWithRelations).to.equal(withRelations);
        expect(metadata?.modelCustomProduct).to.equal(customTitle);
      });

      it('keeps cache entries isolated between model constructors', () => {
        @model()
        class FirstProduct {}

        @model()
        class SecondProduct {}

        const firstSchema = getJsonSchema(FirstProduct, {title: 'Shared'});
        const secondSchema = getJsonSchema(SecondProduct, {title: 'Shared'});

        expect(getJsonSchema(FirstProduct, {title: 'Shared'})).to.equal(
          firstSchema,
        );
        expect(getJsonSchema(SecondProduct, {title: 'Shared'})).to.equal(
          secondSchema,
        );
        expect(firstSchema).to.not.equal(secondSchema);
      });
    });
  });
});
