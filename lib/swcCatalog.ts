/** SWC registry anchors injected into the LLM prompt — defensive descriptions only. */
export const SWC_KNOWLEDGE: Record<
  string,
  { id: string; title: string; pattern: string; remediation: string }
> = {
  "SWC-107": {
    id: "SWC-107",
    title: "Reentrancy",
    pattern:
      "External interaction (.call / .delegatecall / .transfer / .send) occurs before storage that the function relies on is updated.",
    remediation:
      "Checks-Effects-Interactions: update storage first, then interact. Add a reentrancy guard (nonReentrant) for value transfers.",
  },
  "SWC-104": {
    id: "SWC-104",
    title: "Unchecked Call Return Value",
    pattern:
      "Low-level .call / .delegatecall / .send return value is discarded instead of require(success) or if (!success) revert.",
    remediation:
      "Assign (bool success, bytes memory data) and require(success). Prefer high-level interfaces that revert on failure.",
  },
  "SWC-105": {
    id: "SWC-105",
    title: "Unprotected Ether Withdrawal / Missing Access Control",
    pattern:
      "Public or external state-changing functions that look privileged (ownership, mint, pause, upgrade) lack onlyOwner / onlyRole / auth.",
    remediation:
      "Restrict with Ownable or AccessControl modifiers; keep sensitive logic internal behind a guarded entry point.",
  },
  "SWC-115": {
    id: "SWC-115",
    title: "Authorization through tx.origin (related: missing address validation)",
    pattern:
      "Constructor or setter stores an address parameter without rejecting address(0), which can brick ownership or token routing.",
    remediation: 'require(account != address(0), "zero address") before assignment.',
  },
};
