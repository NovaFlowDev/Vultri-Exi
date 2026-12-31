# Vult-Exi

AI-assisted security scanner for Solidity smart contracts (MVP).

It runs static checks for reentrancy, unchecked calls, access control, and zero-address issues. If you add an API key, it also generates explanations and suggested fixes with an LLM.

## Quick Start

```bash
npm install
cp .env.example .env.local   # optional: add OPENROUTER_API_KEY or OPENAI_API_KEY
npm run dev
```

## Usage

Send a `POST` request to `/api/scan`:

```json
{ "sourceCode": "pragma solidity ^0.8.0; contract Example { ... }" }
```

Without an API key, you still get static findings (`llm_status: skipped_no_key`).

## Note

This is an MVP. It can miss issues or report false positives, so it doesn't replace a professional audit.

## Reliability checks

Run `npm test`, `npm run lint` and `npm run build`. Tests use Node's test runner and mocked AI responses. They require no keys or live provider access.

The Solidity parser checks syntax and function ranges. Detection remains heuristic. The service does not execute contracts or resolve imports. Syntax rejection returns HTTP 422. Incomplete scans return warnings, retained signals and a null overall_score. A complete scan starts at 100 and deducts 25 per critical, 15 per high, 8 per medium and 3 per low signal, with a floor of zero. This score does not establish security.

Optional AI requests contain only predefined rule identifiers. AI text is unverified commentary. The server computes the report independently of model output.
