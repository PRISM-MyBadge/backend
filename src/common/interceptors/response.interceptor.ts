import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import {
  RESPONSE_MESSAGE_KEY,
  type ResponseMessageResolver,
} from '../decorators/response-message.decorator.js';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, unknown> {
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<unknown> {
    const response = context.switchToHttp().getResponse();

    const messageResolver = this.reflector.get<
      string | ResponseMessageResolver
    >(RESPONSE_MESSAGE_KEY, context.getHandler());

    return next.handle().pipe(
      map((data) => {
        const message = this.resolveMessage(
          messageResolver,
          data,
          response.statusCode,
        );

        return {
          statusCode: response.statusCode,
          message,
          data,
        };
      }),
    );
  }

  private resolveMessage(
    messageResolver: string | ResponseMessageResolver | undefined,
    data: T,
    statusCode: number,
  ): string {
    if (typeof messageResolver === 'function') {
      return messageResolver(data);
    }

    if (typeof messageResolver === 'string') {
      return messageResolver;
    }

    return this.getDefaultMessage(statusCode);
  }

  private getDefaultMessage(statusCode: number): string {
    switch (statusCode) {
      case 201:
        return 'Created successfully';

      case 204:
        return 'Operation completed successfully';

      default:
        return 'Request successful';
    }
  }
}
