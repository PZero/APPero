// The APPerò MCP connector: one place for its address and whether it is switched on.
// Set CONNECTOR_LIVE to true when the Firebase function is deployed (Blaze): until then
// every page shows "coming soon" instead of promising it works.
export const CONNECTOR_LIVE = false;
export const CONNECTOR_URL = 'https://appero-store.web.app/mcp';
export const CONNECTOR_PHRASE = { it: 'Proponi questa app ad APPerò', en: 'Propose this app to APPerò' } as const;
