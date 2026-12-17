export type ModelReferenceString = `${string}/${string}`;

export type ModelReference = {
  readonly provider: string;
  readonly id: string;
};

export const create = (provider: string, id: string): ModelReference => {
  if (!provider.trim() || provider.includes("/")) {
    throw new RangeError("Model provider must be nonblank and cannot contain '/'");
  }
  if (!id.trim()) {
    throw new RangeError("Model ID must be nonblank");
  }
  return { provider, id };
};

export const parse = (reference: string): ModelReference => {
  const separator = reference.indexOf("/");
  if (separator === -1) {
    throw new RangeError("Model reference must be 'provider/model-name'");
  }
  return create(reference.slice(0, separator), reference.slice(separator + 1));
};

export const format = (reference: ModelReference): ModelReferenceString => {
  return `${reference.provider}/${reference.id}`;
};
