// Copyright IBM Corp. and LoopBack contributors 2019,2020. All Rights Reserved.
// Node module: @loopback/cli
// This file is licensed under the MIT License.
// License text available at https://opensource.org/licenses/MIT

const debug = require('./debug')('discover-relations');
const path = require('path');
const fs = require('fs');
const ast = require('ts-morph');
const utils = require('./utils');

const SUPPORTED_RELATION_TYPES = ['belongsTo', 'hasOne', 'hasMany'];

function getSourceFile(project, filePath) {
  return (
    project.getSourceFile(filePath) ||
    (fs.existsSync(filePath)
      ? project.addSourceFileAtPath(filePath)
      : undefined)
  );
}

function addNamedImports(sourceFile, moduleName, names) {
  const uniqueNames = [...new Set(names.filter(Boolean))];
  if (uniqueNames.length === 0) return;

  const existingDecl = sourceFile.getImportDeclaration(
    item => item.getModuleSpecifierValue() === moduleName,
  );

  if (!existingDecl) {
    sourceFile.addImportDeclaration({
      moduleSpecifier: moduleName,
      namedImports: uniqueNames,
    });
    return;
  }

  const importedNames = new Set(
    existingDecl.getNamedImports().map(item => item.getName()),
  );

  for (const name of uniqueNames) {
    if (!importedNames.has(name)) {
      existingDecl.addNamedImport(name);
      importedNames.add(name);
    }
  }
}

function normalizeKey(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function formatTargetSegment(
  targetModel,
  relationType,
  {forceSingular = false} = {},
) {
  const shouldSingularize =
    forceSingular || relationType === 'hasOne' || relationType === 'belongsTo';
  const inflected = shouldSingularize
    ? utils.pluralize.singular(targetModel)
    : utils.pluralize(targetModel);

  return utils.kebabCase(inflected);
}

function countMatchingPairRelations(rel, allRelations) {
  const srcKey = normalizeKey(rel.sourceModel);
  const tgtKey = normalizeKey(rel.targetModel);
  const relType = normalizeKey(rel.type);

  return allRelations.filter(
    item =>
      normalizeKey(item.sourceModel) === srcKey &&
      normalizeKey(item.targetModel) === tgtKey &&
      normalizeKey(item.type) === relType,
  ).length;
}

function buildRelationUriPath(rel, allRelations) {
  const isSelfRef =
    normalizeKey(rel.sourceModel) === normalizeKey(rel.targetModel);
  const hasMultiplePairRelations =
    countMatchingPairRelations(rel, allRelations) > 1;
  const sourcePlural = utils.kebabCase(utils.pluralize(rel.sourceModel));
  const targetSegment = formatTargetSegment(rel.targetModel, rel.type);

  // Simple path when there is only one relation between two distinct models.
  if (!isSelfRef && !hasMultiplePairRelations) {
    return `/${sourcePlural}/{id}/${targetSegment}`;
  }

  let relationSegment = targetSegment;
  if (hasMultiplePairRelations) {
    const qualifier = utils.kebabCase(rel.relationName || rel.foreignKeyName);
    if (qualifier) {
      relationSegment =
        rel.type === 'belongsTo'
          ? `${qualifier}-${targetSegment}`
          : `${targetSegment}-${qualifier}`;
    }
  }

  if (isSelfRef) {
    relationSegment = `${relationSegment}-${utils.kebabCase(rel.type)}`;
  }

  return `/${sourcePlural}/{id}/${relationSegment}`;
}

function resolveRelationName(rel, usedNames, allRelations = []) {
  const {type, sourceModel, targetModel, name, foreignKeyName} = rel;

  if (name && name.trim()) {
    const explicit = utils.camelCase(name.trim());
    if (!usedNames.has(explicit)) {
      usedNames.add(explicit);
      return explicit;
    }
  }

  const cleanFk = foreignKeyName
    ? foreignKeyName.replace(/(?:_id|Id)$/, '')
    : '';
  const isSelfRef = normalizeKey(sourceModel) === normalizeKey(targetModel);
  const hasMultiplePairRelations =
    countMatchingPairRelations(rel, allRelations) > 1;

  let base;
  if (type === 'belongsTo') {
    base = utils.camelCase(cleanFk || targetModel || 'relation');
  } else {
    let target = targetModel || 'relation';
    if (type === 'hasMany') {
      const lower = target.toLowerCase();
      if (!/(?:s|sh|ch|x|z)$/i.test(target) || /(?:us|is)$/i.test(lower)) {
        target = /[^aeiou]y$/i.test(target)
          ? `${target.slice(0, -1)}ies`
          : `${target}s`;
      }
    }

    base =
      (isSelfRef || hasMultiplePairRelations) && cleanFk
        ? utils.camelCase(`${target}_by_${cleanFk}`)
        : utils.camelCase(target);
  }

  let candidate = base || 'relation';
  if (!usedNames.has(candidate)) {
    usedNames.add(candidate);
    return candidate;
  }

  const hint = cleanFk || foreignKeyName || type || 'rel';
  candidate = utils.camelCase(`${base}_${hint}`) || `${base}Rel`;
  if (!usedNames.has(candidate)) {
    usedNames.add(candidate);
    return candidate;
  }

  let counter = 2;
  while (usedNames.has(`${candidate}_${counter}`)) {
    counter++;
  }

  const finalName = `${candidate}_${counter}`;
  usedNames.add(finalName);
  return finalName;
}

function addModelRelation(project, projectRoot, relation, relationName) {
  const {sourceModel, targetModel, type, foreignKeyName} = relation;
  const sourceClassName = utils.toClassName(sourceModel);
  const targetClassName = utils.toClassName(targetModel);
  const modelFilePath = path.join(
    projectRoot,
    'src',
    'models',
    `${utils.kebabCase(sourceModel)}.model.ts`,
  );

  const modelFile = getSourceFile(project, modelFilePath);
  if (!modelFile) return;

  addNamedImports(modelFile, '@loopback/repository', [type]);
  if (sourceModel !== targetModel) {
    addNamedImports(modelFile, '.', [targetClassName]);
  }

  const modelClass = modelFile.getClass(sourceClassName);
  if (!modelClass) return;

  // belongsTo decorates the existing foreign-key property; other relations use a new property.
  const propertyName =
    type === 'belongsTo' && foreignKeyName ? foreignKeyName : relationName;
  const existingProperty = modelClass.getProperty(propertyName);

  const relationConfig = {name: relationName};
  if ((type === 'hasMany' || type === 'hasOne') && foreignKeyName) {
    relationConfig.keyTo = foreignKeyName;
  }

  const configArg = utils.stringifyObject(relationConfig, {
    inlineCharacterLimit: Infinity,
  });

  if (existingProperty && type === 'belongsTo') {
    if (existingProperty.getDecorator(type)) return;

    const decoratorArgs = [`() => ${targetClassName}`, configArg];
    const propertyDecorator = existingProperty.getDecorator('property');
    if (propertyDecorator) {
      const args = propertyDecorator.getArguments();
      if (args.length) {
        decoratorArgs.push(args[0].getText());
      }
      propertyDecorator.remove();
    }

    existingProperty.insertDecorator(0, {
      name: type,
      arguments: decoratorArgs,
    });
    return;
  }

  if (existingProperty) {
    return;
  }

  modelClass.addProperty({
    name: relationName,
    type: type === 'hasMany' ? `${targetClassName}[]` : targetClassName,
    decorators: [
      {
        name: type,
        arguments: [`() => ${targetClassName}`, configArg],
      },
    ],
    leadingTrivia: writer => writer.blankLine(),
  });
}

function getRelationFactoryInfo(relationType) {
  switch (relationType) {
    case 'hasMany':
      return {
        factoryMethod: 'createHasManyRepositoryFactoryFor',
        accessorType: 'HasManyRepositoryFactory',
      };
    case 'hasOne':
      return {
        factoryMethod: 'createHasOneRepositoryFactoryFor',
        accessorType: 'HasOneRepositoryFactory',
      };
    default:
      return {
        factoryMethod: 'createBelongsToAccessorFor',
        accessorType: 'BelongsToAccessor',
      };
  }
}

function addRepositoryRelation(project, projectRoot, relation, relationName) {
  const {
    sourceModel,
    targetModel,
    type,
    sourceModelIdProperty: idProperty,
  } = relation;

  const sourceClassName = utils.toClassName(sourceModel);
  const targetClassName = utils.toClassName(targetModel);
  const sourceFileName = utils.kebabCase(sourceModel);
  const targetFileName = utils.kebabCase(targetModel);

  const repoFilePath = path.join(
    projectRoot,
    'src',
    'repositories',
    `${sourceFileName}.repository.ts`,
  );

  const repoFile = getSourceFile(project, repoFilePath);
  if (!repoFile) return;

  const repoClass = repoFile.getClass(`${sourceClassName}Repository`);
  if (!repoClass) return;

  const targetRepoName = `${targetClassName}Repository`;
  const targetRepoParamName = `${utils.camelCase(targetModel)}RepositoryGetter`;
  const targetRepoImportPath = `./${targetFileName}.repository`;

  addNamedImports(repoFile, '@loopback/core', ['Getter']);
  addNamedImports(repoFile, '@loopback/repository', ['repository']);
  if (sourceModel !== targetModel) {
    addNamedImports(repoFile, targetRepoImportPath, [targetRepoName]);
    addNamedImports(repoFile, '../models', [targetClassName]);
  }

  const constructor = repoClass.getConstructors()[0];
  if (!constructor) {
    debug(`Skipping ${sourceClassName}Repository: no constructor found.`);
    return;
  }

  const hasGetter = constructor
    .getParameters()
    .some(parameter => parameter.getName() === targetRepoParamName);

  if (!hasGetter) {
    constructor.addParameter({
      name: targetRepoParamName,
      type: `Getter<${targetRepoName}>`,
      decorators: [
        {
          name: 'repository.getter',
          arguments: [`'${targetRepoName}'`],
        },
      ],
    });
  }

  const constructorBody = constructor.getBody();
  if (!constructorBody) return;

  const {factoryMethod, accessorType} = getRelationFactoryInfo(type);
  const initialization = `this.${relationName} = this.${factoryMethod}('${relationName}', ${targetRepoParamName});`;
  const inclusionResolver = `this.registerInclusionResolver('${relationName}', this.${relationName}.inclusionResolver);`;
  const bodyText = constructorBody.getText();

  if (!bodyText.includes(initialization)) {
    constructor.addStatements(initialization);
  }
  if (!bodyText.includes(inclusionResolver)) {
    constructor.addStatements(inclusionResolver);
  }

  if (repoClass.getProperty(relationName)) return;

  addNamedImports(repoFile, '@loopback/repository', [accessorType]);
  if (!idProperty || !idProperty.name) {
    debug(
      `Skipping accessor property ${relationName}: source model primary key is missing.`,
    );
    return;
  }

  repoClass.addProperty({
    name: relationName,
    isReadonly: true,
    scope: 'public',
    type: `${accessorType}<${targetClassName}, typeof ${sourceClassName}.prototype.${idProperty.name}>`,
    leadingTrivia: writer => writer.blankLine(),
  });
}

function addControllerImports(
  controllerFile,
  sourceModel,
  targetModel,
  relationType,
) {
  const sourceClassName = utils.toClassName(sourceModel);
  const targetClassName = utils.toClassName(targetModel);
  const sourceRepoName = `${sourceClassName}Repository`;
  const targetRepoName = `${targetClassName}Repository`;

  const repositoryImports = ['repository', 'Filter'];
  const restImports = ['get', 'param', 'getModelSchemaRef'];

  if (relationType === 'hasMany' || relationType === 'hasOne') {
    restImports.push(
      'post',
      'patch',
      'del',
      'requestBody',
      'getWhereSchemaFor',
    );
    repositoryImports.push('CountSchema', 'Where', 'Count');
  }

  addNamedImports(controllerFile, '@loopback/repository', repositoryImports);
  addNamedImports(controllerFile, '@loopback/rest', restImports);
  addNamedImports(
    controllerFile,
    '../models',
    sourceModel === targetModel
      ? [sourceClassName]
      : [sourceClassName, targetClassName],
  );
  addNamedImports(controllerFile, '../repositories', [
    sourceRepoName,
    targetRepoName,
  ]);
}

function buildJsonResponseSpec(description, schemaExpression) {
  return `{
    responses: {
      '200': {
        description: '${description}',
        content: {
          'application/json': {
            schema: ${schemaExpression},
          },
        },
      },
    },
  }`;
}

function buildCountResponseSpec(description) {
  return `{
    responses: {
      '200': {
        description: '${description}',
        content: {'application/json': {schema: CountSchema}},
      },
    },
  }`;
}

function buildWhereParameter(targetClassName) {
  return {
    name: 'where',
    type: `Where<${targetClassName}>`,
    decorators: [
      {
        name: 'param.query.object',
        arguments: [`'where'`, `getWhereSchemaFor(${targetClassName})`],
      },
    ],
  };
}

function buildRequestBodyParameter(paramName, tsType, schemaExpression) {
  return {
    name: paramName,
    type: tsType,
    decorators: [
      {
        name: 'requestBody',
        arguments: [
          `{
            content: {
              'application/json': {
                schema: ${schemaExpression},
              },
            },
          }`,
        ],
      },
    ],
  };
}
function buildControllerMethodBaseName(relation, relationName, allRelations) {
  const {targetModel, foreignKeyName} = relation;
  const targetClassName = utils.toClassName(targetModel);
  // Only append a disambiguating suffix when multiple relations share the same target model.
  if (countMatchingPairRelations(relation, allRelations) <= 1) {
    return targetClassName;
  }

  const qualifier = relationName || foreignKeyName;
  return qualifier
    ? `${targetClassName}${utils.pascalCase(qualifier)}`
    : targetClassName;
}
function addControllerMethod(
  controllerClass,
  relation,
  relationName,
  allRelations,
) {
  const {
    sourceModel,
    targetModel,
    type,
    sourceModelIdProperty: idProperty,
  } = relation;

  if (!idProperty || !idProperty.name || !idProperty.type) {
    debug(
      `Skipping controller method for ${sourceModel} -> ${targetModel}: source model primary key is missing.`,
    );
    return;
  }

  const sourceClassName = utils.toClassName(sourceModel);
  const targetClassName = utils.toClassName(targetModel);
  const sourceRepoParam = `${utils.camelCase(sourceClassName)}Repository`;
  const routePath = buildRelationUriPath(relation, allRelations);
  const methodSubject = buildControllerMethodBaseName(
    relation,
    relationName,
    allRelations,
  );
  const targetParamName = utils.camelCase(targetClassName);

  const idParameter = {
    name: 'id',
    type: `typeof ${sourceClassName}.prototype.${idProperty.name}`,
    decorators: [
      {
        name: `param.path.${idProperty.type}`,
        arguments: ["'id'"],
      },
    ],
  };

  function addMethodIfMissing(methodSpec) {
    if (!controllerClass.getMethod(methodSpec.name)) {
      controllerClass.addMethod(methodSpec);
    }
  }

  if (type === 'hasMany') {
    addMethodIfMissing({
      name: `find${methodSubject}`,
      isAsync: true,
      returnType: `Promise<${targetClassName}[]>`,
      decorators: [
        {
          name: 'get',
          arguments: [
            `'${routePath}'`,
            buildJsonResponseSpec(
              `Array of ${targetClassName} instances belonging to ${sourceClassName}`,
              `{type: 'array', items: getModelSchemaRef(${targetClassName}, {includeRelations: true})}`,
            ),
          ],
        },
      ],
      parameters: [
        idParameter,
        {
          name: 'filter',
          type: `Filter<${targetClassName}>`,
          decorators: [{name: 'param.filter', arguments: [targetClassName]}],
        },
      ],
      statements: [
        `return this.${sourceRepoParam}.${relationName}(id).find(filter);`,
      ],
    });

    addMethodIfMissing({
      name: `create${methodSubject}`,
      isAsync: true,
      returnType: `Promise<${targetClassName}>`,
      decorators: [
        {
          name: 'post',
          arguments: [
            `'${routePath}'`,
            buildJsonResponseSpec(
              `${targetClassName} instance created on ${sourceClassName}`,
              `getModelSchemaRef(${targetClassName})`,
            ),
          ],
        },
      ],
      parameters: [
        idParameter,
        buildRequestBodyParameter(
          `${targetParamName}Data`,
          `Omit<${targetClassName}, 'id'>`,
          `getModelSchemaRef(${targetClassName}, {title: 'New${targetClassName}In${sourceClassName}', exclude: ['id']})`,
        ),
      ],
      statements: [
        `return this.${sourceRepoParam}.${relationName}(id).create(${targetParamName}Data);`,
      ],
    });

    addMethodIfMissing({
      name: `patch${methodSubject}`,
      isAsync: true,
      returnType: 'Promise<Count>',
      decorators: [
        {
          name: 'patch',
          arguments: [
            `'${routePath}'`,
            buildCountResponseSpec(
              `${sourceClassName}.${targetClassName} PATCH success count`,
            ),
          ],
        },
      ],
      parameters: [
        idParameter,
        buildRequestBodyParameter(
          `${targetParamName}Data`,
          `Partial<${targetClassName}>`,
          `getModelSchemaRef(${targetClassName}, {partial: true})`,
        ),
        buildWhereParameter(targetClassName),
      ],
      statements: [
        `return this.${sourceRepoParam}.${relationName}(id).patch(${targetParamName}Data, where);`,
      ],
    });

    addMethodIfMissing({
      name: `delete${methodSubject}`,
      isAsync: true,
      returnType: 'Promise<Count>',
      decorators: [
        {
          name: 'del',
          arguments: [
            `'${routePath}'`,
            buildCountResponseSpec(
              `${sourceClassName}.${targetClassName} DELETE success count`,
            ),
          ],
        },
      ],
      parameters: [idParameter, buildWhereParameter(targetClassName)],
      statements: [
        `return this.${sourceRepoParam}.${relationName}(id).delete(where);`,
      ],
    });

    return;
  }

  if (type === 'hasOne') {
    addMethodIfMissing({
      name: `get${methodSubject}`,
      isAsync: true,
      returnType: `Promise<${targetClassName}>`,
      decorators: [
        {
          name: 'get',
          arguments: [
            `'${routePath}'`,
            buildJsonResponseSpec(
              `${targetClassName} model instance belonging to ${sourceClassName}`,
              `getModelSchemaRef(${targetClassName})`,
            ),
          ],
        },
      ],
      parameters: [idParameter],
      statements: [`return this.${sourceRepoParam}.${relationName}(id).get();`],
    });

    addMethodIfMissing({
      name: `create${methodSubject}`,
      isAsync: true,
      returnType: `Promise<${targetClassName}>`,
      decorators: [
        {
          name: 'post',
          arguments: [
            `'${routePath}'`,
            buildJsonResponseSpec(
              `${targetClassName} model instance created on ${sourceClassName}`,
              `getModelSchemaRef(${targetClassName})`,
            ),
          ],
        },
      ],
      parameters: [
        idParameter,
        buildRequestBodyParameter(
          `${targetParamName}Data`,
          `Omit<${targetClassName}, 'id'>`,
          `getModelSchemaRef(${targetClassName}, {title: 'New${targetClassName}In${sourceClassName}', exclude: ['id']})`,
        ),
      ],
      statements: [
        `return this.${sourceRepoParam}.${relationName}(id).create(${targetParamName}Data);`,
      ],
    });

    addMethodIfMissing({
      name: `patch${methodSubject}`,
      isAsync: true,
      returnType: 'Promise<Count>',
      decorators: [
        {
          name: 'patch',
          arguments: [
            `'${routePath}'`,
            buildCountResponseSpec(
              `${sourceClassName}.${targetClassName} PATCH success count`,
            ),
          ],
        },
      ],
      parameters: [
        idParameter,
        buildRequestBodyParameter(
          `${targetParamName}Data`,
          `Partial<${targetClassName}>`,
          `getModelSchemaRef(${targetClassName}, {partial: true})`,
        ),
        buildWhereParameter(targetClassName),
      ],
      statements: [
        `return this.${sourceRepoParam}.${relationName}(id).patch(${targetParamName}Data, where);`,
      ],
    });

    addMethodIfMissing({
      name: `delete${methodSubject}`,
      isAsync: true,
      returnType: 'Promise<Count>',
      decorators: [
        {
          name: 'del',
          arguments: [
            `'${routePath}'`,
            buildCountResponseSpec(
              `${sourceClassName}.${targetClassName} DELETE success count`,
            ),
          ],
        },
      ],
      parameters: [idParameter, buildWhereParameter(targetClassName)],
      statements: [
        `return this.${sourceRepoParam}.${relationName}(id).delete(where);`,
      ],
    });

    return;
  }

  if (type === 'belongsTo') {
    addMethodIfMissing({
      name: `get${methodSubject}`,
      isAsync: true,
      returnType: `Promise<${targetClassName}>`,
      decorators: [
        {
          name: 'get',
          arguments: [
            `'${routePath}'`,
            buildJsonResponseSpec(
              `${targetClassName} belonging to ${sourceClassName}`,
              `getModelSchemaRef(${targetClassName})`,
            ),
          ],
        },
      ],
      parameters: [idParameter],
      statements: [`return this.${sourceRepoParam}.${relationName}(id);`],
    });
  }
}

function resolveControllerNames(relation, allRelations) {
  const {sourceModel, targetModel, type, foreignKeyName} = relation;
  const sourceFile = utils.kebabCase(sourceModel);
  const targetFile = utils.kebabCase(targetModel);
  const sourceClass = utils.toClassName(sourceModel);
  const targetClass = utils.toClassName(targetModel);

  let fileBase = `${sourceFile}-${targetFile}`;
  let classBase = `${sourceClass}${targetClass}`;

  const isSelfRef = normalizeKey(sourceModel) === normalizeKey(targetModel);
  const matchingCount = countMatchingPairRelations(relation, allRelations);

  if (isSelfRef) {
    fileBase = `${sourceFile}-${utils.kebabCase(type)}-${targetFile}`;
    classBase = `${sourceClass}${utils.toClassName(type)}${targetClass}`;
  }

  if (matchingCount > 1 && foreignKeyName) {
    const fkKebab = utils.kebabCase(foreignKeyName);
    const fkClass = utils.toClassName(foreignKeyName);
    if (type === 'hasMany') {
      fileBase = `${sourceFile}-${targetFile}-${fkKebab}`;
      classBase = `${sourceClass}${targetClass}${fkClass}`;
    } else if (type === 'belongsTo') {
      fileBase = `${sourceFile}-${fkKebab}-${targetFile}`;
      classBase = `${sourceClass}${fkClass}${targetClass}`;
    }
  }

  return {
    controllerFileName: `${fileBase}.controller.ts`,
    controllerClassName: `${classBase}Controller`,
  };
}

function addRelationController(
  project,
  projectRoot,
  relation,
  relationName,
  allRelations,
) {
  const {sourceModel, targetModel, type} = relation;
  const sourceClassName = utils.toClassName(sourceModel);
  const {controllerFileName, controllerClassName} = resolveControllerNames(
    relation,
    allRelations,
  );

  const controllerPath = path.join(
    projectRoot,
    'src',
    'controllers',
    controllerFileName,
  );

  const controllerFile =
    getSourceFile(project, controllerPath) ||
    project.createSourceFile(controllerPath, '');

  addControllerImports(controllerFile, sourceModel, targetModel, type);

  let controllerClass = controllerFile.getClass(controllerClassName);
  if (!controllerClass) {
    const sourceRepoName = `${sourceClassName}Repository`;
    const sourceRepoParam = `${utils.camelCase(sourceClassName)}Repository`;

    controllerClass = controllerFile.addClass({
      name: controllerClassName,
      isExported: true,
    });
    controllerClass.addConstructor({
      parameters: [
        {
          name: sourceRepoParam,
          type: sourceRepoName,
          decorators: [
            {
              name: 'repository',
              arguments: [sourceRepoName],
            },
          ],
          scope: 'public',
        },
      ],
    });
  }
  addControllerMethod(controllerClass, relation, relationName, allRelations);
  controllerFile.formatText();
}

/**
 * Updates model and repository files, then generates relation controllers.
 *
 * @param {Array<Object>} relations Relation configuration objects.
 * @param {string} projectRoot Application project directory.
 * @returns {Promise<void>}
 */
async function discoverRelations(relations, projectRoot) {
  if (!Array.isArray(relations) || relations.length === 0) {
    debug('No relations provided for discovery.');
    return;
  }

  debug(`Processing ${relations.length} relations`);

  const tsConfigPath = path.join(projectRoot, 'tsconfig.json');
  const hasTsConfig = fs.existsSync(tsConfigPath);
  const astConfigs = {
    manipulationSettings: {
      indentationText: ast.IndentationText.TwoSpaces,
      insertSpaceAfterOpeningAndBeforeClosingNonemptyBraces: false,
      newLineKind: ast.NewLineKind.LineFeed,
      quoteKind: ast.QuoteKind.Single,
    },
  };
  if (hasTsConfig) {
    astConfigs.tsConfigFilePath = path.join(projectRoot, 'tsconfig.json');
  }
  const project = new ast.Project(astConfigs);
  if (!hasTsConfig) {
    project.addSourceFilesAtPaths(path.join(projectRoot, 'src/models/**/*.ts'));
  }

  // Collect valid relations first so pair counts reflect the full set before resolving names.
  const validRelations = [];
  for (const relation of relations) {
    if (!relation) continue;
    const {sourceModel, targetModel, type} = relation;
    if (!sourceModel || !targetModel || !type) continue;

    if (!SUPPORTED_RELATION_TYPES.includes(type)) {
      debug(`Skipping unsupported relation type: ${type}`);
      continue;
    }

    validRelations.push(relation);
  }

  const allRelations = validRelations.map(relation => ({
    sourceModel: relation.sourceModel,
    targetModel: relation.targetModel,
    type: relation.type,
    foreignKeyName: relation.foreignKeyName,
  }));

  const usedNamesBySourceModel = new Map();
  const resolvedRelations = validRelations.map(relation => {
    if (!usedNamesBySourceModel.has(relation.sourceModel)) {
      usedNamesBySourceModel.set(relation.sourceModel, new Set());
    }

    const relationName = resolveRelationName(
      relation,
      usedNamesBySourceModel.get(relation.sourceModel),
      allRelations,
    );

    allRelations.find(
      item =>
        item.sourceModel === relation.sourceModel &&
        item.targetModel === relation.targetModel &&
        item.type === relation.type &&
        item.foreignKeyName === relation.foreignKeyName &&
        !item.relationName,
    ).relationName = relationName;

    return {relation, relationName};
  });

  for (const {relation, relationName} of resolvedRelations) {
    debug(
      `Processing ${relation.type} relation from ${relation.sourceModel} to ${relation.targetModel} (${relationName})`,
    );
    addModelRelation(project, projectRoot, relation, relationName);
    addRepositoryRelation(project, projectRoot, relation, relationName);
    addRelationController(
      project,
      projectRoot,
      relation,
      relationName,
      allRelations,
    );
  }

  await project.save();
  debug(
    'Models, repositories, relations, and controllers generated and saved successfully.',
  );
}

module.exports = {
  discoverRelations,
};
