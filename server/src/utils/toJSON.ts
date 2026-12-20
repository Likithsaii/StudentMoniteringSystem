/**
 * Builds a Mongoose toJSON transform that deletes the given fields.
 * Parameters are typed `unknown` so the function is assignable to the
 * schema-specific transform signature of every model.
 */
export const stripFields =
  (...fields: string[]) =>
  (_doc: unknown, ret: unknown): unknown => {
    const out = ret as Record<string, unknown>
    for (const field of fields) delete out[field]
    return out
  }
