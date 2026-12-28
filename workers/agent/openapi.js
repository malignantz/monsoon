// The /v1 description, built from the same tool definitions MCP serves.
import { GUIDE, TOOLS } from './tools.js';

const answer = (description) => ({ description, content: { 'application/json': { schema: { type: 'object' } } } });

export function openapi() {
  return {
    openapi: '3.1.0',
    info: { title: 'Monsoon', version: '1.0.0', description: GUIDE },
    servers: [{ url: 'https://api.monsoon.fyi' }],
    security: [{ bearer: [] }],
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    paths: Object.fromEntries(
      Object.entries(TOOLS).map(([name, t]) => [
        `/v1/${name}`,
        {
          post: {
            operationId: name,
            summary: t.title,
            description: t.description,
            requestBody: { required: true, content: { 'application/json': { schema: t.input } } },
            responses: {
              200: answer('The answer'),
              400: answer('A problem with the request; `error` says what to change'),
              401: answer('Missing or wrong token'),
              429: answer('Too many calls; wait a minute')
            }
          }
        }
      ])
    )
  };
}
