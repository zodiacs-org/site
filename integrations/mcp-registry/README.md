# Official MCP Registry Manifest (`org.zodiacs/astrology`)

`server.json` is the canonical manifest for the hosted Zodiacs MCP server at `https://zodiacs.org/mcp`.

Its `version` is pinned by `tests/api/mcp-registry-server-json.test.ts` to match `AI_VERSION` in `src/ai-tools/contracts.ts`.

## Validate locally (read-only)

```bash
mcp-publisher validate integrations/mcp-registry/server.json
```

## Publish a new version (owner only, after production serves the matching `AI_VERSION`)

1. Confirm domain proof is live (`https://zodiacs.org/.well-known/mcp-registry-auth` returns `200`).
2. Authenticate using the `org.zodiacs` HTTP domain-proof private key, publish, and log out:

```bash
mcp-publisher login http --domain zodiacs.org --private-key "<hex>"
mcp-publisher publish integrations/mcp-registry/server.json
mcp-publisher logout
```

3. Deprecate the older duplicate `io.github.zodiacs-org/zodiacs` listing once `org.zodiacs/astrology` is current and the site's published files name it (`public/llms.txt` and `public/llms-full.txt` do from this change). `zodiacs-org` is a GitHub user account, so `io.github.zodiacs-org/*` is its own namespace, which `mcp-publisher login github` grants when signed in as `zodiacs-org`:

```bash
mcp-publisher login github
mcp-publisher status --status deprecated --message "Superseded by org.zodiacs/astrology" io.github.zodiacs-org/zodiacs 0.6.6
mcp-publisher logout
```

A deprecated listing stays visible with that message. The registry does not let a published version's other metadata change, so check `server.json` before step 2.
