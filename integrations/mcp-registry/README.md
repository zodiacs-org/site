# Official MCP Registry Manifest (`org.zodiacs/astrology`)

`server.json` is the canonical manifest for the hosted Zodiacs MCP server at `https://zodiacs.org/mcp`.

Its `version` is pinned by `tests/api/mcp-registry-server-json.test.ts` to match `AI_VERSION` in `src/ai-tools/contracts.ts`.

## Validate locally (read-only)

```bash
mcp-publisher validate integrations/mcp-registry/server.json
```

## Publish a new version (owner only, after production serves the matching `AI_VERSION`)

1. Confirm domain proof is live (`https://zodiacs.org/.well-known/mcp-registry-auth` returns `200`).
2. Authenticate using the `org.zodiacs` HTTP domain-proof private key, publish, and log out. Load the key from its file into a variable, so it is never typed into a command or left in shell history:

```bash
MCP_PRIVATE_KEY=$(tr -d '\n' < ~/.zodiacs/org-zodiacs-registry.key)
mcp-publisher login http --domain zodiacs.org --private-key "$MCP_PRIVATE_KEY"
unset MCP_PRIVATE_KEY
mcp-publisher publish integrations/mcp-registry/server.json
mcp-publisher logout
```

The private key is kept on Dias's Mac at `~/.zodiacs/org-zodiacs-registry.key` (64 hex characters, readable by his account only). A copy belongs in his password manager. It was made on 1 December 2026, after the key of 16 November could not be found; `public/.well-known/mcp-registry-auth` holds its public half. The private half is never committed, pasted or printed. If it is lost again, make a new pair, replace that public file through a pull request, and publish once it is live.

3. Deprecate the older duplicate `io.github.zodiacs-org/zodiacs` listing once `org.zodiacs/astrology` is current and the site's published files name it (`public/llms.txt` and `public/llms-full.txt` do from this change). `zodiacs-org` is a GitHub user account, so `io.github.zodiacs-org/*` is its own namespace, which `mcp-publisher login github` grants when signed in as `zodiacs-org`:

```bash
mcp-publisher login github
mcp-publisher status --status deprecated --message "Superseded by org.zodiacs/astrology" io.github.zodiacs-org/zodiacs 0.6.6
mcp-publisher logout
```

A deprecated listing stays visible with that message. The registry does not let a published version's other metadata change, so check `server.json` before step 2.
