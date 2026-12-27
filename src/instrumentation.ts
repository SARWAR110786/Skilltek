/**
 * The hosting does not let the server open its own pages, which Next.js tries after every save to spare one page load.
 * The save itself is finished by then and the browser opens the next page normally, so this one message is not a fault.
 */
const NOT_A_FAULT = "failed to get redirect response";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // The database code reads the clock when it loads. Loaded here, it never happens in the middle of the first page.
  await import("@prisma/client/runtime/client");
  const write = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (args[0] !== NOT_A_FAULT) write(...args);
  };
}
