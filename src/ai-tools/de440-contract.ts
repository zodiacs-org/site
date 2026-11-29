import { ENGINE_VERSION } from '@zodiacs/engine';
import { COMPUTE_SCHEMAS } from '../lib/compute-api/openapi';
import { AI_VERSION } from './contracts';

/**
 * How /mcp/de440 names itself in initialize. /mcp keeps { name: 'zodiacs', version } as published. Both serve the
 * same tools on JPL DE440; this route, where DE440 was offered before /mcp had it, keeps the name clients know the
 * connector by, and says which route and engine it is in its title and in the version's build metadata, which
 * semver leaves out when it orders versions.
 */
export function de440ServerInfo() {
  return { name: 'zodiacs', title: `Zodiacs (JPL DE440, engine ${ENGINE_VERSION})`, version: `${AI_VERSION}+de440.${ENGINE_VERSION}` };
}

/** The route value vercel.json gives /mcp/de440/health, this route's status check. /mcp/health keeps /mcp's reply. */
export const DE440_HEALTH_ROUTE = 'de440-health';

/** The route's status reply, which names its service and engine; /mcp keeps its published reply. */
export function de440Health() {
  return { service: 'zodiacs-mcp-de440', version: AI_VERSION, engine: ENGINE_VERSION, transport: 'stateless-streamable-http', ready: true };
}

/** Use the compute API backend wherever a DE440 tool advertises a calculation. */
export function de440OutputSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(de440OutputSchema);
  if (!schema || typeof schema !== 'object') return schema;
  const node = schema as Record<string, unknown>;
  const properties = node.properties as { name?: { const?: string }; ephemeris?: object } | undefined;
  if (properties?.name?.const === '@zodiacs/engine' && properties.ephemeris) {
    return COMPUTE_SCHEMAS.Backend;
  }
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, de440OutputSchema(value)]));
}

export function describeDe440Tools(result: { tools?: unknown } | undefined) {
  if (!Array.isArray(result?.tools)) return;
  for (const tool of result.tools) {
    if (tool.outputSchema) tool.outputSchema = de440OutputSchema(tool.outputSchema);
    if (typeof tool.description !== 'string') continue;
    // Both hosted addresses publish the corrected calculation. The definitions in source keep their published wording.
    tool.description = tool.description.replace(/ Its times for a slow planet's sign change [^.]+\./u, ' Sign change times use DE440.');
  }
}
