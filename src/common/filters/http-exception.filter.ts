import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse();

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    let message = 'Internal server error';
    let data: unknown = null;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    }

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const errorResponse = exceptionResponse as {
        message?: string | string[];
        error?: string;
      };

      if (Array.isArray(errorResponse.message)) {
        message = 'Validation failed';

        data = {
          errors: errorResponse.message,
        };
      } else if (typeof errorResponse.message === 'string') {
        message = errorResponse.message;
      }
    }

    response.status(statusCode).json({
      statusCode,
      message,
      data,
    });
  }
}
