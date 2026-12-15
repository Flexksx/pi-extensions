export class ModelReference {
  readonly provider: string;
  readonly modelName: string;

  constructor({ provider, modelName }: { provider: string; modelName: string }) {
    if (provider.trim() === "" || provider.includes("/")) {
      throw new RangeError("Model provider must be nonblank and cannot contain '/'");
    }
    if (modelName.trim() === "") {
      throw new RangeError("Model name must be nonblank");
    }
    this.provider = provider;
    this.modelName = modelName;
  }

  static parse(reference: string): ModelReference {
    const separator = reference.indexOf("/");
    if (separator < 0) {
      throw new RangeError("Model reference must be 'provider/model-name'");
    }
    return new ModelReference({
      provider: reference.slice(0, separator),
      modelName: reference.slice(separator + 1),
    });
  }

  toString(): string {
    return `${this.provider}/${this.modelName}`;
  }
}
