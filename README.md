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