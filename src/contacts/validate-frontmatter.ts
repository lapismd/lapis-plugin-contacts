import Ajv from "ajv";
import addFormats from "ajv-formats";
import schema from "../../schemas/contact.schema.json";

const ajv = new Ajv({ strictTypes: false });
addFormats(ajv);
const validate = ajv.compile(schema);
// Existing vault files can predate stable IDs. The store assigns one on opening.
const validateLegacy = ajv.compile({
  ...schema,
  required: [],
  anyOf: [{ required: ["name"] }, { required: ["names"] }],
});
export function checkFrontmatter(fields: Record<string, unknown>) {
  const check = Object.hasOwn(fields, "resourceName")
    ? validate
    : validateLegacy;
  if (!check(fields))
    throw Error(ajv.errorsText(check.errors, { dataVar: "Contact" }));
}
