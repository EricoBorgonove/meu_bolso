export class HttpError extends Error {
  /** retryAfter: segundos até poder tentar de novo, enviado no cabeçalho Retry-After (429). */
  constructor(public status: number, message: string, public retryAfter?: number) {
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
