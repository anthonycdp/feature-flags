/**
 * Error handling middleware
 */

import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../types';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(message: string, statusCode: number, code: string, details?: Record<string, unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.name = 'AppError';
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  const error: ApiError = {
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.path} not found`,
    statusCode: 404,
  };
  res.status(404).json(error);
}

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction): void {
  console.error('Error:', err);

  if (err instanceof AppError) {
    const error: ApiError = {
      code: err.code,
      message: err.message,
      details: err.details,
      statusCode: err.statusCode,
    };
    res.status(err.statusCode).json(error);
    return;
  }

  // Handle JSON parsing errors
  if (err instanceof SyntaxError && 'body' in err) {
    const error: ApiError = {
      code: 'INVALID_JSON',
      message: 'Invalid JSON in request body',
      statusCode: 400,
    };
    res.status(400).json(error);
    return;
  }

  // Generic error
  const error: ApiError = {
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
    statusCode: 500,
  };
  res.status(500).json(error);
}
