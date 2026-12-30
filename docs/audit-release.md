# Raj AI release guide

This is a review branch. Do not publish or merge without Raj’s approval. The existing manual Publish portfolio jobs only accept main. Branch CI runs checks. No DNS, Pages origin, OIDC trust or IAM expansion is needed for the local review.

## 1. Local verification

Use Python 3.12 and Node 24 from the extracted project root. Keep the generated files out of source control.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
npm ci
npx playwright install chromium
npm test
OMP_NUM_THREADS=1 python -m scripts.evaluate > /tmp/raj-ranks.json
node --import tsx scripts/review.js < /tmp/raj-ranks.json > /tmp/raj-review.json
npm run dev
```

Open http://127.0.0.1:8787 and /lab/. With no key, the local fallback is expected. For real generation, set OPENAI_API_KEY in private .dev.vars, restart and check the server response. Revoke any previously shared credential, replace it in Secrets Manager and recycle warm Lambda instances. Never put a key in .env, HTML, logs or GitHub Pages.

## 2. GitHub and AWS settings to verify

| Location | Variable | Expected value or action |
| --- | --- | --- |
| production | AWS_ROLE_ARN | arn:aws:iam::495392543369:role/GitHubPortfolioDeployRole |
| production | AWS_REGION / STACK_NAME | ap-south-1 / raj-portfolio-api |
| production | SECRET_ARN | Full ARN for portfolio/openai-api-key in Mumbai. Store only the raw key in the secret. |
| production | SITE_ORIGINS | https://rajkumarv.in,https://www.rajkumarv.in |
| production | RETRIEVAL | Set lexical for initial release. hybrid, auto or unset can use a verified index. |
| production | EMBEDDING_INDEX_SHA256 | Leave unset until validation. Then use the lowercase 64-character digest below. |
| github-pages | SITE_URL | https://rajkumarv.in |
| github-pages | CHAT_API_URL | Confirm stack ChatEndpoint. Last observed https://8hlox72i19.execute-api.ap-south-1.amazonaws.com/api/chat |

Check environment overrides as well as repository variables. GitHub OIDC trust must match the repository and production environment. Keep existing scoped permissions for SAM, S3, ECR, Lambda, API Gateway and DynamoDB. The deploy role needs s3:GetObject on portfolio/index/* in the private artifact bucket. The runtime role needs access to its specific secret, log group and quota table. Lambda reads the index from the image. No runtime S3 grant is required. Keep the generation model and quotas unchanged.

## 3. Optional hybrid trial

In an authorized isolated environment, use the same knowledge revision and embedding model as the server (default text-embedding-3-small). The following first command makes a billable batch request. The final command uploads a private artifact only when authorized. Use an authorized publisher with write access and confirm the account before running it.

```sh
python -m backend.ingest
INDEX_SHA=$(shasum -a 256 knowledge_base/embeddings.json | awk '{print $1}')
echo "$INDEX_SHA"
aws s3 cp knowledge_base/embeddings.json "s3://raj-portfolio-artifacts-495392543369-ap-south-1/portfolio/index/$INDEX_SHA.json" --region ap-south-1
```

Test locally first by setting RETRIEVAL=hybrid in .dev.vars and restarting. Test the same 30 labeled questions with lexical and hybrid in separate runs under quota. Capture actual ranking, retrieval/total times, evidence IDs, provider token breakdown and errors. Judge final answers blind against the supporting passages. Compare cost, cold starts and p95 end-to-end latency. Keep lexical if quality regresses or spend and latency are unacceptable. Re-index whenever the source corpus or model changes. An invalid digest, missing artifact, bad corpus, model mismatch or unusable query vector leaves lexical available. A generation failure triggers labeled browser fallback.

For AWS staging, isolate the stack, allowed origin, secret, runtime role, quota table policies and artifact location. The supplied SAM template pins a production role and account. Adapt a staging copy and verify scope before deploying. Do not run the production workflow for staging.

## 4. Only after approval

1. Review the branch diff and CI, then merge after approval. Run Publish portfolio on main with target backend. Confirm stack success and GET /api/health.
2. With authorization for a paid test, run `node scripts/smoke.js "$CHAT_API_URL" https://rajkumarv.in` using the stack output in the shell. Health alone cannot verify model access.
3. Verify the Pages variables, then run target pages. Inspect the built raj-api meta tag. Test the real browser preflight and POST, final done event, sources, disclosure state, mobile menu, lab and PDF. Check current role, Wipro follow-up and contact scope. Match the UI ranking to the response.
4. Monitor CloudWatch for 429s, timeouts, invalid_dense_index and semantic_ranking_unavailable. Review billing and execution times. If hybrid misbehaves, set RETRIEVAL=lexical and redeploy backend after approval. For broader regressions restore the previous paired frontend, backend and matching knowledge revision, then repeat smoke checks.
