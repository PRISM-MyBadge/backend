import { SetMetadata } from '@nestjs/common';

export const RESPONSE_MESSAGE_KEY = 'response_message';

export type ResponseMessageResolver = (data: unknown) => string;

export const ResponseMessage = (message: string | ResponseMessageResolver) =>
  SetMetadata(RESPONSE_MESSAGE_KEY, message);
