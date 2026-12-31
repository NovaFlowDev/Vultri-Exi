<div align="center">

# 🛡️ Vultri-Exi

**A pre-audit scanner for Solidity: catch common bugs before you pay for an audit.**

![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)
![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)

[Example](#-example) · [Quick start](#-quick-start) · [What it checks](#-what-it-checks) · [Limitations](#-limitations) · [Roadmap](#️-roadmap)

</div>

---

Paste a contract into the web app. Fast static heuristics flag risky patterns, and an optional LLM layer explains each finding and suggests a defensive fix.

```mermaid
flowchart LR
    A[Solidity source] --> B[Static heuristics]
    B --> C{API key set?}
    C -- yes --> D[LLM explanation and fix]
    C -- no --> E[Built-in fix hints]
    D --> F[Risk dashboard]
    E --> F
```

## 🎬 Example

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract VulnerableVault {
    mapping(address => uint256) public balances;
    address public owner;

    constructor(address _owner) {
        owner = _owner;
    }

    function deposit() external payable {
        balances[msg.sender] += msg.value;
    }

    function withdraw() external {
        uint256 amount = balances[msg.sender];
        (bool ok, ) = msg.sender.call{value: amount}("");
        balances[msg.sender] = 0;
    }

    function setOwner(address newOwner) public {
        owner = newOwner;
    }
}
```

Static scan result: **5 findings, score 29/100** (higher is healthier).

| Severity | Function      | Finding                    |
| -------- | ------------- | -------------------------- |
| Critical | `withdraw`    | Reentrancy risk            |
| High     | `withdraw`    | Unchecked external call    |
| High     | `setOwner`    | Missing access control     |
| Medium   | `setOwner`    | Missing zero-address check |
| Medium   | `constructor` | Missing zero-address check |

## 🚀 Quick start

You need Node.js 18.18 or newer.

```bash
git clone https://github.com/NovaFlowDev/Vultri-Exi.git
cd Vultri-Exi
npm install
cp .env.example .env
npm run dev
```

Open <http://localhost:3000> and click **Run scan**. The example contract is already loaded.

### Configuration

An API key is optional. Without one you still get findings, fix hints and a score.

| Variable             | Purpose                                                  |
| -------------------- | -------------------------------------------------------- |
| `OPENROUTER_API_KEY` | Use OpenRouter (takes priority)                          |
| `OPENAI_API_KEY`     | Use OpenAI directly                                      |
| `LLM_MODEL`          | `openai/gpt-4o` for OpenRouter, `gpt-4o` for OpenAI      |
| `LLM_TIMEOUT_MS`     | Request timeout, default `60000`                         |

> **Using OpenAI directly?** Change `LLM_MODEL` in `.env` to `gpt-4o`.

> **Privacy:** with a key set, snippets of flagged code are sent to your LLM provider.

## 🔍 What it checks

| Check                   | Severity | Flags                                                                | Reference |
| ----------------------- | -------- | -------------------------------------------------------------------- | --------- |
| Reentrancy              | Critical | An external call followed by a state write                           | [SWC-107](https://swcregistry.io/docs/SWC-107) |
| Unchecked external call | High     | `call`, `delegatecall`, `staticcall` or `send` with no result check  | [SWC-104](https://swcregistry.io/docs/SWC-104) |
| Missing access control  | High     | Privileged-looking public functions with no recognized guard         | [SWC-105](https://swcregistry.io/docs/SWC-105) |
| Zero-address validation | Medium   | Address parameters in constructors and setters with no `0` check     | |

## ⚠️ Limitations

Vultri-Exi is a first pass, **not an audit**.

- Detection is pattern-based (regex and brace matching), not a full Solidity parser or dataflow analysis.
- `(bool ok, ) = ...` followed by `require(ok)` can still be reported as unchecked.
- Inline guards such as `require(msg.sender == owner)` are not recognized, so protected functions may be flagged.
- `nonReentrant` and `whenNotPaused` are treated as access guards, which can hide a real access-control bug.
- LLM explanations and scores can be wrong. Verify every suggestion.

Get a professional audit before deploying to mainnet, and never paste private keys or seed phrases.

## 🏗️ Project layout

```text
app/
├── page.tsx            # Dashboard
└── api/scan/route.ts   # Scan endpoint
lib/
├── analyzer.ts         # Static heuristics
├── aiEnricher.ts       # LLM explanations and fallback
└── types.ts
scripts/
└── smoke-scan.ts       # Quick command-line check of the analyzer
```

## 🗺️ Roadmap

- [x] **v0.1:** four static checks, LLM explanations, risk dashboard
- [ ] **v0.2:** Slither integration, more rules, SARIF/JSON export, tests
- [ ] **v0.3:** multi-agent adjudication, Foundry proof-of-concept generation
- [ ] **v0.4:** GitHub Action, API, VS Code extension, multi-chain scanning

## 🤝 Contributing

1. Fork the repo and create a branch: `git checkout -b feat/my-detector`
2. Make your change in `lib/analyzer.ts`
3. Check it with `npx tsx scripts/smoke-scan.ts`
4. Open a pull request with the contract you tested and the output

**Good first issues:** fix the unchecked-call false positive, add a `tx.origin` check, add a test suite.

## 📜 License

MIT

<div align="center">

⭐ If Vultri-Exi helped you, star the repo.

</div>
