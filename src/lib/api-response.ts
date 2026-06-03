import { NextResponse } from "next/server";
import { ApiError } from "./errors";

export function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

export function error(err: ApiError | Error) {
  const apiErr = err instanceof ApiError ? err : new ApiError("INTERNAL_ERROR", err.message, 500);
  return NextResponse.json(
    { data: null, error: { code: apiErr.code, message: apiErr.message } },
    { status: apiErr.status }
  );
}
