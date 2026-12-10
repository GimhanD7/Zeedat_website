/*
 * A stand-in server for unit tests: routes is { 'POST /auth/sign-in': answer },
 * where an answer is data, a function of the request, or { status, error }.
 * Returns the list of requests it received.
 */
import axios from 'axios';
import { setApiAdapter } from '../../src/services/apiClient.js';

export function fakeApi(routes) {
  const requests = [];
  setApiAdapter(async config => {
    const [path, query = ''] = config.url.split('?');
    const request = { method: config.method.toUpperCase(), path, query, headers: config.headers.toJSON(), body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data };
    requests.push(request);
    if (config.signal?.aborted) throw new axios.CanceledError();
    let answer = routes[`${request.method} ${path}`];
    if (answer === undefined) answer = { status: 404, error: { code: 'not-found', message: `No fake answer for ${request.method} ${path}` } };
    if (typeof answer === 'function') answer = await answer(request);
    if (answer instanceof Error) throw new axios.AxiosError('Network Error', 'ERR_NETWORK', config);
    const failed = Boolean(answer?.error);
    const response = { status: failed ? answer.status : 200, headers: answer?.csrf ? { 'x-csrf-token': answer.csrf } : {}, data: failed ? { error: answer.error } : { data: answer?.csrf ? answer.data : answer }, config };
    if (failed) throw new axios.AxiosError('Failed', 'ERR_BAD_REQUEST', config, null, response);
    return response;
  });
  return requests;
}
