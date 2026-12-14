import { HttpIntegrationHarness } from '../support/builders/HttpIntegrationHarness';

describe('Swagger /docs and RFC 7807 error catalog (API-05 / #11)', () => {
  it('should_expose_swagger_ui_and_rfc7807_examples_for_400_401_403_404_409_when_requesting_docs', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      // Act
      const docsHtml = await harness.http.get('/docs/');
      const docsJson = await harness.http.get('/docs-json');

      // Assert
      expect(docsHtml.status).toBe(200);
      expect(docsJson.status).toBe(200);
      const body = docsJson.body as {
        paths: Record<string, unknown>;
        components: {
          responses: Record<
            string,
            {
              content: {
                'application/problem+json': { example: { status: number } };
              };
            }
          >;
        };
      };
      expect(body.paths['/health']).toBeDefined();
      expect(body.paths['/auth/register']).toBeDefined();
      expect(body.paths['/auth/login']).toBeDefined();
      expect(
        body.components.responses.BadRequest?.content[
          'application/problem+json'
        ]?.example.status,
      ).toBe(400);
      expect(
        body.components.responses.Unauthorized?.content[
          'application/problem+json'
        ]?.example.status,
      ).toBe(401);
      expect(
        body.components.responses.Forbidden?.content['application/problem+json']
          ?.example.status,
      ).toBe(403);
      expect(
        body.components.responses.NotFound?.content['application/problem+json']
          ?.example.status,
      ).toBe(404);
      expect(
        body.components.responses.Conflict?.content['application/problem+json']
          ?.example.status,
      ).toBe(409);
    } finally {
      await harness.close();
    }
  });
});
