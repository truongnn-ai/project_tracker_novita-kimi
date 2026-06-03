export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 400
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const UnauthorizedError = new ApiError("UNAUTHORIZED", "Unauthorized", 401);
export const ForbiddenError = new ApiError("FORBIDDEN", "Forbidden", 403);
export const NotFoundError = new ApiError("NOT_FOUND", "Not found", 404);
export const ConflictError = new ApiError("CONFLICT", "Conflict", 409);
