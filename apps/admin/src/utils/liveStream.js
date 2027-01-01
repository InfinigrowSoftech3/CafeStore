import { getAccessToken, subscribeToLiveStream as sharedSubscribeToLiveStream } from '@cafe/shared';
import { env } from '../config/env';

export const subscribeToLiveStream = (path, options = {}) =>
  sharedSubscribeToLiveStream(path, {
    baseUrl: env.apiUrl,
    getAccessToken,
    ...options,
  });
