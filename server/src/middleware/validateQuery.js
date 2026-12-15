export function validateQuery(schema) {
  return (request, response, next) => {
    const result = schema.safeParse(request.query);

    if (!result.success) {
      return response.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Query validation failed.',
          details: result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        },
      });
    }

    request.validatedQuery = result.data;
    return next();
  };
}
