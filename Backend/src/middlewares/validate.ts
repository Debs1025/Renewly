import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';

export interface ValidationSchemas<
  TParams extends ZodTypeAny | undefined = undefined,
  TQuery extends ZodTypeAny | undefined = undefined,
  TBody extends ZodTypeAny | undefined = undefined,
> {
  params?: TParams;
  query?: TQuery;
  body?: TBody;
}

export interface ValidatedData<TParams = unknown, TQuery = unknown, TBody = unknown> {
  params: TParams;
  query: TQuery;
  body: TBody;
}

/**
 * Express 5 exposes req.query as a read-only getter, so validated inputs are
 * stored on res.locals.validated rather than mutating req.query.
 */
export function validate<
  TParams extends ZodTypeAny | undefined = undefined,
  TQuery extends ZodTypeAny | undefined = undefined,
  TBody extends ZodTypeAny | undefined = undefined,
>(schemas: ValidationSchemas<TParams, TQuery, TBody>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const validated: ValidatedData = {
      params: schemas.params ? schemas.params.parse(req.params) : req.params,
      query: schemas.query ? schemas.query.parse(req.query) : req.query,
      body: schemas.body ? schemas.body.parse(req.body) : req.body,
    };

    res.locals['validated'] = validated;
    next();
  };
}

export function getValidated<TParams = unknown, TQuery = unknown, TBody = unknown>(
  res: Response,
): ValidatedData<TParams, TQuery, TBody> {
  return res.locals['validated'] as ValidatedData<TParams, TQuery, TBody>;
}

export type InferSchema<T extends ZodTypeAny> = z.infer<T>;
