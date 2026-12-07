import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createCommerceMcpServer } from "./server";

const server = createCommerceMcpServer();

server.connect(new StdioServerTransport()).catch((error: unknown) => {
  console.error("CommerceOS AI MCP server could not start.", error);
  process.exitCode = 1;
});
