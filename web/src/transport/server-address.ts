interface PageLocation {
  readonly protocol: string;
  readonly host: string;
}

// While developing, the page and the server are on different addresses and the setting says where
// the server is. Served by the server itself, the page just talks to wherever it came from.
export function serverAddress(configured: string | undefined, location: PageLocation): string {
  if (configured !== undefined && configured !== "") return configured;
  const scheme = location.protocol === "https:" ? "wss" : "ws";
  return `${scheme}://${location.host}`;
}
