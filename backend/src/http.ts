export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function invalid(message: string): never {
  throw new HttpError(400, message);
}

export function notFound(message: string): never {
  throw new HttpError(404, message);
}

export function conflict(message: string): never {
  throw new HttpError(409, message);
}
