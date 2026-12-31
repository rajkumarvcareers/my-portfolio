# Raj Kumar Vankudoth · Portfolio and Raj AI

The browser displays the existing portfolio, interactive skill map, neural field, case studies, Gmail links, résumé and 3D lab. FastAPI serves the website locally and processes chat requests. The same Python handler can run on AWS Lambda behind API Gateway with GitHub Pages serving the frontend.

## Run on your Mac

Use Python 3.12, Node.js 20.20.2 or 24, and npm. The included tsx loader handles TypeScript imports on Node 20. Extract the archive into a new directory and open Terminal in the folder containing package.json. Avoid mixing files with the older Worker version.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
npm ci
npm run dev
```

Open http://127.0.0.1:8787. The web server serves only dist and the two API endpoints. The lab is at /lab/. Press Control+C to stop. For later sessions activate the virtual environment and run npm run dev again. Rebuild after changes to browser code or data. If Python 3.12 is missing and Homebrew is installed, use `brew install python@3.12`.

## Connect Raj AI

The app runs without credentials. Concise, labeled local summaries appear when the server cannot generate a grounded answer. For generation, create a private file named .dev.vars in the project root. Set OPENAI_API_KEY to your key in that file using NAME=value syntax. The backend also recognizes the previous Chat-bot-api name. Set only one. Restart the server. An existing hosted secret stays on its original service and cannot travel through an archive.

- Public build inputs go in .env. SITE_URL defaults to https://rajkumarv.in and CHAT_API_URL defaults to /api/chat. Use an absolute HTTPS endpoint ending in /api/chat for split hosting.
- The default generation model is gpt-6-luna, preserving the existing configuration. Check access for your account. Override OPENAI_MODEL if necessary. GPT-5 and GPT-6 model IDs use reasoning effort none. The backend omits TEMPERATURE unless set to a value between 0 and 2. Only set it for a model that accepts it.
- The default response limit is 380 tokens (MAX_TOKENS range 16–1000). TIMEOUT_MS defaults to 22000 and accepts 500–25000. The client stops waiting after 30 seconds. The provider transport retries a transient 502, 503 or 504 once within the same deadline when no Retry-After header is supplied.
- Local use accepts the same origin. Set ALLOWED_ORIGINS to exact comma-separated HTTPS frontend origins in production. Use .env.example as a reference. Never put secrets in public variables, GitHub Pages, client code or chat.
- For one potentially billable test with the server running, use the following in a second Terminal window from this directory.

```sh
node scripts/smoke.js http://127.0.0.1:8787/api/chat http://127.0.0.1:8787
```

The test checks for evidence ID 1, a citation and completion metrics. In the UI select Tell me about Raj and open Execution details. The panel shows the model and token count on successful generation.

## How a question moves through the system

1. The browser runs local search over 57 public passages. Contact, résumé and local job comparisons stay in the browser. Start a comparison with `JD:` or `Job match:`. Inputs over 500 characters, up to 3,000, use local search. The panel holds up to ten turns in memory. A canonical topic carries forward until a switch or reset. Voice input depends on browser services.
2. FastAPI validates the origin, JSON type and 4 KiB body limit. Pydantic requires q, optional prev (both at most 500 characters) and an optional boolean technical flag. The server checks sensitive topics and independently retrieves evidence. The browser cannot supply model instructions, evidence or a destination URL.
3. LangGraph runs retrieval, generation and citation validation. The server excludes three contact records. FAISS ranks normalized TF-IDF vectors by cosine similarity with intent-specific filtering. Ranked queries use three passages, four for technical requests. Scoped metadata routes use up to six. No eligible evidence means no generation. The browser fallback remains independent of Python.
4. A LangChain Core prompt template constrains the OpenAI Responses request. The evidence, current question and previous question are serialized as untrusted data. The backend checks completion and numeric citation IDs against selected records. Invalid responses trigger local fallback. Citation checks cannot establish that every claim is true.
5. POST /api/chat returns three newline-delimited JSON events, containing ids, delta and completion metrics. As before, the server checks the entire answer before releasing it. The browser buffers deltas until validation completes. GET /api/health is a liveness check and does not test model access.

## Optional semantic retrieval

Lexical mode works offline and has no embedding charges. To add OpenAI embeddings, configure your backend key and run the following with the virtual environment active.

```sh
python -m backend.ingest
```

This sends the 54 non-contact passages to the embeddings API, using text-embedding-3-small by default. It writes knowledge_base/embeddings.json locally. Set RETRIEVAL=hybrid in .dev.vars and restart. The server builds a second normalized FAISS index. For queries with multiple candidates, it embeds the question and combines ranks within the lexical candidate set. A failed query embedding falls back to lexical ordering. Each eligible query may incur embedding and generation charges. Regenerate the file after changing the knowledge base or EMBEDDING_MODEL. A missing or mismatched index keeps lexical search active.

## Maintenance

| Location | Responsibility |
| --- | --- |
| frontend/pages and frontend/content | Visible HTML, navigation, skill cards, work history, projects and metadata |
| frontend/public/assets | Original résumé, social card and favicon |
| frontend/src | Browser interactions, styles, diagrams, WebGL field and canvas fallback |
| frontend/src/chat | Single chat panel, speech controls, answer rendering and API client |
| frontend/src/lab | Stage controller, local computation, camera, geometry and shaders |
| shared | Browser-only TypeScript retrieval, knowledge validation and vector math |
| knowledge_base/portfolio.json | Approved public facts with stable citation IDs |
| backend | Python configuration, API, quota, ingestion, FAISS, graph, provider and Lambda adapter |
| scripts and tests | Build, smoke check, Node, Pytest and Playwright suites |
| docs | Deployment guide, verification notes and original screenshots |

Each passage is an editorial chunk. Keep a stable positive integer id, a matching HTML section, title, tags and text no longer than 1,200 characters. Keep the career, overview and impact tag prefixes used in routing. Update the visible content and retrieval tests together. Rebuild both halves and keep their data revisions aligned.

The 3D lab processes pasted text in the browser, chunks paragraphs into up to 70 words, computes TF-IDF and retrieves evidence. The labeled simulated inference stage extracts matching passages. It never sends lab data to the assistant. Drag to orbit, zoom, switch camera views, inspect machines or run, pause, step and reset. The procedural meshes and shaders are included. The skill map vector view is illustrative.

## Verification

```sh
npm run build
npm run check
npx playwright install chromium
npm test
npm run visual
```

The first two commands cover compilation, type checking, Node tests and Pytest. The browser tests intercept the chat HTTP request to exercise both outcomes without billing. The optional visual test compares exact PNGs at three viewport widths. Fonts, drivers, browser builds and the current footer year affect pixels. Use CHROMIUM_PATH to point to an existing browser.

See [Deployment](docs/deployment.md) and [Verification](docs/audit.md). The workflows publish only on manual dispatch.
# my-portfolio

## Conversation verification

Run npm test in the configured development environment. For browser replay against an isolated server, use a clean checkout without .dev.vars or provider credentials. Install Playwright Chromium first.

```sh
npm run build
REPORT=/tmp/cases.json node --import tsx tests/dialogue.js
python -m uvicorn backend.main:app --host 127.0.0.1 --port 18988
# In another shell from the same directory
node tests/session.js /tmp/cases.json /tmp/results.json
python -m scripts.evaluate | node --import tsx scripts/review.js > /tmp/retrieval.json
```

The offline benchmark uses a 16-dimensional latent semantic projection as a proxy. It does not qualify hosted embeddings for release. Keep the production workflow lexical until a separate staging evaluation measures provider quality, latency and cost. Maintain employer, project and topic evidence IDs in knowledge_base/employment.json alongside portfolio.json and recheck both runtimes after edits.
