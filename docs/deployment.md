# Deployment

The existing site, DNS and Cloudflare secret are separate from this source package. Use a staging hostname and AWS stack before any cutover. Deployment creates billable resources. A secret bound to a Cloudflare Worker is not available to Lambda.

## Single host with Docker

From the project directory, build the full site with `docker build -t raj-portfolio .`. Create a local .dev.vars containing a raw OPENAI_API_KEY assignment or leave the file empty for local search. Start with

```sh
docker run --rm --env-file .dev.vars -p 127.0.0.1:8787:8787 raj-portfolio
```

The image serves the frontend and API together. The public URL defaults to https://rajkumarv.in. Configure TLS at the host for a public launch. Never bake secrets into an image. For multiple replicas set QUOTA_TABLE and provide an AWS role for the DynamoDB table described below. The default in-memory counters reset on restart.

## AWS Lambda and API Gateway

1. Install Docker, the AWS CLI and AWS SAM CLI. Use an authorized staging profile. Verify the account with `aws sts get-caller-identity`. Use a Linux x86_64 build runner or Docker with x86_64 emulation for the Lambda image. The Lambda Dockerfile packages the Python app and data, excluding the frontend build.
2. In AWS Secrets Manager, create a secret with the raw API key as plain text, without a JSON wrapper. Use the default service encryption key or grant the execution role decrypt access on your customer-managed key. Copy the secret ARN only. Keep the original Cloudflare secret in place for the live version.
3. From the project root run
   ```sh
   sam validate --lint
   sam build
   sam deploy --guided --resolve-image-repos
   ```
   Choose a new stack name, for example raj-chat-staging. Set SecretArn to the ARN. SiteOrigins takes comma-separated origins with schemes and no trailing slash or repository path. For a GitHub preview include https://rajkumarvcareers.github.io. The custom domain defaults cover https://rajkumarv.in and https://www.rajkumarv.in. Leave Retrieval at lexical for the first test. Review generated resources, IAM permissions and charges before confirming. The API is public.
4. Copy the ChatEndpoint stack output. GET /api/health on that host should return an ok flag. To exercise the actual provider, run the smoke script from the README with the HTTPS chat endpoint and the allowed site origin. Check the full browser flow as well. The model must be available to the key's project. Cold starts and API timeouts can cause local fallback.
5. For optional hybrid mode, generate knowledge_base/embeddings.json locally before sam build and select hybrid at deploy time. Ensure the same model and corpus are used on both sides. The generated data is ignored by Git. See [release settings](audit-release.md) for the checked index workflow and lexical fallback.

## GitHub Pages

Publish only dist. Set SITE_URL to the final public site URL and CHAT_API_URL to the Lambda HTTPS endpoint ending in /api/chat. Set both values in .env for local builds or as GitHub repository variables for Actions. The site uses relative static asset URLs and supports a project path. Check that API Gateway accepts the actual browser Origin. Use an HTTPS URL to avoid mixed content. In GitHub Pages settings select GitHub Actions and retain the custom domain and HTTPS configuration. DNS is managed separately.

The CI workflow runs automatically on push and pull requests. Publishing requires manual dispatch on main after checks pass. Protect the production and github-pages environments with reviewer approval. For the backend target configure an AWS deployment role trusted by GitHub OIDC for this repository and environment. Set AWS_ROLE_ARN, AWS_REGION, SECRET_ARN, STACK_NAME and SITE_ORIGINS. Only the runtime role should read the model key. For the pages target set the public variables above after validating the API. No raw key goes in Actions or the frontend.

## Operations

API Gateway throttles requests. The Python quota uses two conditional DynamoDB updates in a single transaction, with a string partition key slot and TTL attribute expires_at. Limits are global across visitors, eight admitted requests per minute and fifty per UTC day. Failed provider calls count toward admission. The database contains counters only. The API allows exact configured origins, but a public API can be called outside a browser. Consider additional edge abuse controls and billing alerts. No Redis service is required for this corpus.

Logs include response time and token usage or a sanitized status code. Keep external tracing disabled for visitor privacy. Secrets Manager values are cached per warm runtime. Recycle the runtime on key rotation. If rollback is needed, restore the prior frontend and API revisions as a pair. Keep the original site online until the new endpoint and model are verified.
