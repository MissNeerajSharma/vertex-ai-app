import { NextFunction, Request, RequestHandler, Response } from 'express';

// Express 4 doesn't forward rejected promises from async handlers to next() — left unhandled,
// they crash the whole process instead of failing just the one request. Wrap every route.
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
