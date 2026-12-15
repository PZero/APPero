import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { SCHEMA_PATH } from './paths.js';
import { finding } from './findings.js';

let validator;
function getValidator() {
  if (!validator) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    validator = ajv.compile(JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')));
  }
  return validator;
}

/** Validate a parsed appero.json. Returns a list of listing findings (empty = valid). */
export function validateAppero(data) {
  const validate = getValidator();
  if (validate(data)) return [];
  return validate.errors.map((e) => {
    const where = e.instancePath || '(root)';
    const extra = e.params?.additionalProperty ? ` "${e.params.additionalProperty}"` : '';
    return finding({
      id: 'appero.invalid',
      area: 'listing',
      level: 'blocking',
      title: `appero.json: ${where} ${e.message}${extra}`,
      why: 'The store reads appero.json to build your listing; an invalid file cannot be published.',
      evidence: `${where}: ${e.message}${extra}${e.params?.allowedValues ? ` (allowed: ${e.params.allowedValues.join(', ')})` : ''}`,
      fix: 'Fix the field in appero.json. The schema is at https://pzero.github.io/APPero/schema/appero.v1.json',
      docs: '#6-apperojson',
    });
  });
}
