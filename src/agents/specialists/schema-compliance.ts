export const SCHEMA_COMPLIANCE_RULES = `STRICT SCHEMA COMPLIANCE (MANDATORY)
- Output must match the JSON template exactly with all keys present.
- Never omit keys, even when data is unknown or not needed.
- Never output null or undefined anywhere in the JSON.
- Every field named "alternative" must be present and must be a string. If there is no meaningful alternative, use "not_applicable".
- Every required string field must be a string value. Use "not_applicable" when you do not have enough context.
- Every required array field must be an array. Use [] when empty.
- Every required object field must be an object with all its required keys present.`;
