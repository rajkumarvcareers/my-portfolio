# Raj portfolio • production review

Base: rajkumarvcareers/my-portfolio at 985305486ea7ef05d9b88788d566e14387127812.
Review only. No AWS writes, remote changes, workflow runs or IAM changes.

## Local review

From a clean checkout on the matching revision, use git apply --check with the included patch before applying it on a new local branch. Stop on a mismatch. Run the full repository CI locally before merging. This review used selected backend and infrastructure files from GitHub, Python 3.12 and locally available dependency versions. It did not run Docker, Playwright, the full npm suite or live AWS tests.

## Request path

Previously FastAPI parsed the request and the graph reserved two global counters before provider access. Now the same graph reserves both global and visitor minute/day pairs in a single conditional DynamoDB transaction. Global limits remain 8 per minute and 50 per UTC day. Each source IP gets 3 per minute and 15 per UTC day. Fixed windows allow bursts across boundaries. Shared networks share limits and changing addresses can create new identities. This limits admitted requests, not retries, billable tokens or total AWS charges. Local preview retains the original in-memory global behavior.

The API Gateway v2 source address stays in request context. HMAC-derived visitor slots change daily and are eligible for TTL deletion at UTC midnight. Deletion is asynchronous. No raw IP is written by the quota code. Review unrelated platform access logs separately. Reserve failures stop provider access. Confirmed conditional failures produce 429 with seconds until reset. Other cancellations, missing identity and secret/storage errors produce 503. Provider failures still return 502 and the existing client fallback is unchanged. A transaction may complete after a local timeout, consuming a slot. FastAPI continues to own CORS and exposes Retry-After. Keep the OPTIONS event.

## Deployment gates

1. Before enabling the new Lambda image, provision a dedicated random Secrets Manager SecretString named raj-portfolio-api/visitor-hmac in ap-south-1 with at least 32 random bytes encoded as text. Never reuse the provider key. The existing runtime policy reportedly permits only the provider secret. Separately approve GetSecretValue on the exact additional ARN and any required customer-managed KMS decrypt permission. Without access, provider-backed chat returns 503. Test actual access in staging without printing the value. Rotate at a UTC day boundary and refresh warm environments. Daily derived keys are cached per process. Midday master rotation may split visitor counters.
2. Review the existing production OIDC subject and audience, required reviewers and main-only branch protection. Keep Pages and backend environments distinct. Confirm scoped CloudFormation authority for alarms and for log import/retention separately. Check stack replacement and rollback requirements before narrowing delete rights. Do not grant wildcard admin access.
3. In staging, verify Secrets Manager access and real cancellation reason codes. Confirm denied requests consume no global quota, upstream 429 maps to 502, and missing quota dependencies return 503. Test approved and rejected browser origins, health, a successful anonymous provider chat, and the frontend fallback. The existing deployment health check alone cannot verify provider access.
4. Review a SAM change set for unintended resource replacements. Preserve the existing manual workflow. Four five-minute alarms watch Lambda Errors >=2, Throttles >=1, Maximum Duration >=22400 ms and HTTP API 5xx >=2 on the default stage. Missing data is non-breaching. AlarmTopicArn defaults to empty, so alarms only evaluate. The existing workflow does not pass this optional parameter. Set an approved existing regional SNS ARN through reviewed stack parameters or an approved workflow update, confirm subscriptions and test delivery before relying on alerts.
5. For logs, identify the actual physical Lambda name and log group owner. If already managed, change the owning template only. Otherwise import the existing /aws/lambda/<FunctionName> into a separate stack using ops/retention.yaml, logical ID ChatLogs and LogGroupName as the identifier. Set FunctionName to the verified physical name and ApplyRetention=no. Do not create a duplicate. Check drift, log protection, encryption, tags and historical retention requirements. Preserve needed history before approving a second update with ApplyRetention=yes. Review any future Lambda replacement for log-group drift.

## Costs and lifecycle review

The account budget list and existing notifications remain unverified. Paginate DescribeBudgets and inspect notifications and subscribers before proposing any new budget. Prefer existing alerts at 50%, 80% and 100% actual plus 100% forecast. Review OpenAI spend separately. Cost Explorer's estimated zero is inconclusive.

Illustrative monthly baseline at AWS example prices is USD 0.40 for one secret plus four standard single-metric alarms at USD 0.10 each, or USD 0.80 before credits, local rates, tax and usage. Check Mumbai rates. At 50 accepted reservations per day for 30 days there are up to 3,000 extra successful transactional item updates, plus rejected attempts and secret lookups. Notification and log costs vary. See https://aws.amazon.com/secrets-manager/pricing/ and https://aws.amazon.com/cloudwatch/pricing/.

Inventory S3 portfolio/ objects, ECR tags and deployed image digests first. Retain all current, staged and rollback references including untagged digests. Preview ECR expiration candidates and review S3 candidates against release history. Apply rules only in the confirmed owner stack after review. No expiration or budget changes are included.

## Rollback

Record the current template, parameters and immutable image digest before release. Retain the prior build. If 5xx, quotas or preflight regress, restore the known-good template and image together through the approved release process. Recheck anonymous chat and health. Revert alarm configuration separately if needed. Do not delete the imported group or assume expired logs can be restored. Handle secret and IAM cleanup separately after rollback verification.
